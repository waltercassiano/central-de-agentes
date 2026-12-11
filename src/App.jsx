import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { db } from './db';
import { loadConfigFromStorage, saveConfigToStorage } from './config/defaults';
import { loadDemoAgentsAndSkills } from './config/demoAgents';
import { fetchGithubAgentsAndSkills } from './services/githubService';
import { connectMcpServer, disconnectMcpClient, callMcpTool } from './services/mcpService';
import {
  compileSystemPrompt,
  formatMcpToolsForOpenAI,
  extractMentionsInOrder,
  extractAllToolCalls,
  extractTasksFromText,
  extractSubtasksFromText,
  pickNextDebateSpeaker,
} from './services/promptCompiler';
import { invokeAgentLLM } from './services/llmService';
import {
  getAvailableVoices,
  speakAgentResponse,
  stopSpeaking,
  isSpeechRecognitionSupported,
  createSpeechRecognition,
  mapSpeechRecognitionError,
  ensureMicrophonePermission,
  checkMicrophonePermissionState,
  mergeTranscriptSegments,
} from './services/voiceService';
import { VoiceRecorderHud, VoiceMicButton } from './components/VoiceRecorderControls';
import KanbanBoardView from './components/KanbanBoardView';
import ConfigModal from './components/ConfigModal';
import VaultUnlockModal from './components/VaultUnlockModal';
import AppearancePopover from './components/AppearancePopover';
import BrandLogo from './components/BrandLogo';
import {
  DEFAULT_APPEARANCE,
  loadAppearanceFromStorage,
  saveAppearanceToStorage,
  applyAppearanceToDocument,
  subscribeToSystemTheme,
} from './services/appearanceService';
import {
  isDrawerViewport,
  getDefaultPanelVisibility,
} from './utils/responsiveLayout';
import {
  isFirstAccessSetup,
  hasEncryptedVault,
  encryptSecretsToVault,
  decryptSecretsFromVault,
  getVaultMetadata,
  removeEncryptedVault,
  clearPlaintextSecretsFromLocalStorage,
  clearSessionSecrets,
} from './services/secretVaultService';
import { evaluatePassphrase } from './services/passphrasePolicy';
import TaskEditModal from './components/TaskEditModal';
import DebateSetupModal from './components/DebateSetupModal';
import RoutinesView from './components/RoutinesView';
import RoutineFormModal from './components/RoutineFormModal';
import {
  isRoutineExpired,
  computeNextRunAt,
  resolveRoutineStatus,
  formatShortDateTime,
  renderRoutinePrompt,
  createRoutineTickerWorker,
  acquireRoutineRunLock,
} from './services/routineScheduler';
import {
  normalizeTaskStatus,
  getNotificationPermission,
  requestNotificationPermission,
  notifyTaskStatusChange,
} from './services/notificationService';
import {
  extractAssetsFromText,
  saveAssetToDB,
  saveUploadedFileAsAsset,
  downloadAsset,
  deleteAssetById,
  deleteAssetsByTaskId,
  deleteAssetsByTaskIds,
  slugifyFilename,
  buildAssetsPromptContext,
} from './services/assetService';

const STATUS_BADGE_STYLES = {
  idle: 'bg-slate-900/80 text-slate-400 border-slate-700/60',
  connecting: 'bg-amber-950/50 text-amber-300 border-amber-700/60 animate-pulse',
  connected: 'bg-emerald-950/50 text-emerald-300 border-emerald-700/60',
  error: 'bg-red-950/50 text-red-300 border-red-700/60',
};

export function App() {
  const [appearance, setAppearance] = useState(loadAppearanceFromStorage);
  const [config, setConfig] = useState(loadConfigFromStorage);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [tempConfig, setTempConfig] = useState(config);
  const [isFirstAccess, setIsFirstAccess] = useState(() => isFirstAccessSetup());
  const [isVaultLocked, setIsVaultLocked] = useState(() => hasEncryptedVault());
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(true);
  const [isLegacyWeakPassword, setIsLegacyWeakPassword] = useState(false);
  const [openConfigInPasswordChange, setOpenConfigInPasswordChange] = useState(false);
  const vaultPassphraseRef = useRef('');
  const [activeAdminTab, setActiveAdminTab] = useState('chat');
  const [isDrawerMode, setIsDrawerMode] = useState(() =>
    typeof window !== 'undefined' ? isDrawerViewport(window.innerWidth) : false
  );
  const [showLeftPanel, setShowLeftPanel] = useState(
    () =>
      getDefaultPanelVisibility(typeof window !== 'undefined' ? window.innerWidth : 1440).left
  );
  const [showRightPanel, setShowRightPanel] = useState(
    () =>
      getDefaultPanelVisibility(typeof window !== 'undefined' ? window.innerWidth : 1440).right
  );
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const [showMobileChatControls, setShowMobileChatControls] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const headerMenuRef = useRef(null);
  const [debateTopic, setDebateTopic] = useState('');

  const [agents, setAgents] = useState([]);
  const [skills, setSkills] = useState([]);
  const [mcpTools, setMcpTools] = useState([]);
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [availableVoices, setAvailableVoices] = useState([]);
  const DEFAULT_VOICE_TEST_TEXT = 'Olá! Esta é uma prévia da minha voz para ajustar tom e velocidade.';
  const [voiceTestText, setVoiceTestText] = useState(() => {
    try {
      return localStorage.getItem('cfg_voice_test_text') || DEFAULT_VOICE_TEST_TEXT;
    } catch {
      return DEFAULT_VOICE_TEST_TEXT;
    }
  });
  const [isTestingVoice, setIsTestingVoice] = useState(false);

  const [githubStatus, setGithubStatus] = useState({ state: 'idle', label: 'Não configurado' });
  const [mcpStatus, setMcpStatus] = useState({ state: 'idle', label: 'Desconectado' });

  const [chatHistory, setChatHistory] = useState([]);
  const [streamingMessage, setStreamingMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeAgentName, setActiveAgentName] = useState(null);
  const [isAutoLooping, setIsAutoLooping] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [debateStage, setDebateStage] = useState(0);
  const [debateParticipants, setDebateParticipants] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('cfg_debate_participants') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [isDebateSetupOpen, setIsDebateSetupOpen] = useState(false);
  const [lastSpokenAgentName, setLastSpokenAgentName] = useState(null);
  const [reactions, setReactions] = useState({});

  const [tasks, setTasks] = useState([]);
  const [assets, setAssets] = useState([]);
  const [editingTask, setEditingTask] = useState(null);
  const [routines, setRoutines] = useState([]);
  const [selectedRoutineId, setSelectedRoutineId] = useState(null);
  const [editingRoutine, setEditingRoutine] = useState(null);
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);
  const [activeTaskCount, setActiveTaskCount] = useState(0);
  const [autoProcessQueue, setAutoProcessQueue] = useState(
    () => localStorage.getItem('cfg_kanban_auto_queue') === 'true'
  );
  const [qaAgentName, setQaAgentName] = useState(
    () => localStorage.getItem('cfg_kanban_qa_agent') || ''
  );
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    () => localStorage.getItem('cfg_kanban_notifications') !== 'false'
  );
  const [notificationPermission, setNotificationPermission] = useState(() =>
    getNotificationPermission()
  );
  const [toastNotifications, setToastNotifications] = useState([]);

  const [speakingAgent, setSpeakingAgent] = useState(null);
  const [prefetchingAgent, setPrefetchingAgent] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceMode, setVoiceMode] = useState('idle');
  const [voiceDraft, setVoiceDraft] = useState({ finalText: '', interimText: '' });
  const [voiceElapsedSeconds, setVoiceElapsedSeconds] = useState(0);
  const [voiceCancelZone, setVoiceCancelZone] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState(null);

  const mcpClientRef = useRef(null);
  const activeAbortControllersRef = useRef(new Set());
  const recognitionRef = useRef(null);
  const micPermissionGrantedRef = useRef(false);
  const voiceSessionIdRef = useRef(0);
  const voiceModeRef = useRef('idle');
  const voicePressStartedAtRef = useRef(0);
  const voicePointerStartXRef = useRef(0);
  const voicePointerIdRef = useRef(null);
  const voiceHoldingRef = useRef(false);
  const voiceCancelZoneRef = useRef(false);
  const voiceStopRequestedRef = useRef(false);
  const voiceCancelledRef = useRef(false);
  const voiceAccumulatedFinalRef = useRef('');
  const voiceCurrentFinalRef = useRef('');
  const voiceCurrentInterimRef = useRef('');
  const voiceFinalizeTimerRef = useRef(null);
  const voiceDurationIntervalRef = useRef(null);
  const voiceAutoRestartTimerRef = useRef(null);
  const voiceAutoRestartCountRef = useRef(0);
  const stopRequestedRef = useRef(false);
  const activeTaskIdsRef = useRef(new Set());

  const isAutoLoopRef = useRef(isAutoLooping);
  isAutoLoopRef.current = isAutoLooping;

  const isProcessingQueueRef = useRef(isProcessingQueue);
  isProcessingQueueRef.current = isProcessingQueue;

  const autoProcessQueueRef = useRef(autoProcessQueue);
  autoProcessQueueRef.current = autoProcessQueue;

  const qaAgentNameRef = useRef(qaAgentName);
  qaAgentNameRef.current = qaAgentName;

  const notificationsEnabledRef = useRef(notificationsEnabled);
  notificationsEnabledRef.current = notificationsEnabled;

  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

  const assetsRef = useRef(assets);
  assetsRef.current = assets;

  const routinesRef = useRef(routines);
  routinesRef.current = routines;

  const routinesLoadedRef = useRef(false);
  const tasksLoadedRef = useRef(false);
  const checkDueRoutinesRef = useRef(null);

  const chatHistoryRef = useRef(chatHistory);
  chatHistoryRef.current = chatHistory;

  const chatContainerRef = useRef(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    applyAppearanceToDocument(appearance);
    if (appearance.theme !== 'system') return undefined;
    return subscribeToSystemTheme(() => {
      applyAppearanceToDocument(appearance);
    });
  }, [appearance]);

  const handleUpdateAppearance = useCallback((partial) => {
    setAppearance((prev) => saveAppearanceToStorage({ ...prev, ...partial }));
  }, []);

  const handleResetAppearance = useCallback(() => {
    setAppearance(saveAppearanceToStorage(DEFAULT_APPEARANCE));
  }, []);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredInstallPrompt(event);
    };
    const handleAppInstalled = () => {
      setDeferredInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallApp = useCallback(async () => {
    if (!deferredInstallPrompt) return;
    try {
      await deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
    } catch {
      // Ignore install prompt cancellations
    } finally {
      setDeferredInstallPrompt(null);
    }
  }, [deferredInstallPrompt]);

  useEffect(() => {
    const handleResize = () => {
      const nextDrawer = isDrawerViewport(window.innerWidth);
      setIsDrawerMode((prev) => {
        if (!prev && nextDrawer) {
          setShowLeftPanel(false);
          setShowRightPanel(false);
        }
        return nextDrawer;
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!isDrawerMode || (!showLeftPanel && !showRightPanel)) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowLeftPanel(false);
        setShowRightPanel(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isDrawerMode, showLeftPanel, showRightPanel]);

  useEffect(() => {
    if (!isHeaderMenuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsHeaderMenuOpen(false);
    };
    const handlePointerDown = (event) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(event.target)) {
        setIsHeaderMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isHeaderMenuOpen]);

  const toggleLeftPanel = useCallback(() => {
    setShowLeftPanel((prev) => {
      const next = !prev;
      if (next && isDrawerMode) {
        setShowRightPanel(false);
      }
      return next;
    });
  }, [isDrawerMode]);

  const toggleRightPanel = useCallback(() => {
    setShowRightPanel((prev) => {
      const next = !prev;
      if (next && isDrawerMode) {
        setShowLeftPanel(false);
      }
      return next;
    });
  }, [isDrawerMode]);

  useEffect(() => {
    db.chatHistory.toArray().then((items) => {
      chatHistoryRef.current = items;
      setChatHistory(items);
    });
    db.tasks.toArray().then(async (items) => {
      const normalized = items.map((t) => {
        const nextStatus = normalizeTaskStatus(t.status);
        return nextStatus !== t.status ? { ...t, status: nextStatus } : t;
      });
      const changed = normalized.filter((t, i) => t.status !== items[i].status);
      if (changed.length > 0) {
        await db.tasks.bulkPut(changed);
      }
      tasksRef.current = normalized;
      setTasks(normalized);
      tasksLoadedRef.current = true;
    });
    db.assets.toArray().then((items) => {
      assetsRef.current = items;
      setAssets(items);
    });
    db.routines.toArray().then((items) => {
      const sorted = [...items].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      routinesRef.current = sorted;
      setRoutines(sorted);
      routinesLoadedRef.current = true;
    });
  }, []);

  const assetsByTaskId = useMemo(() => {
    const map = {};
    assets.forEach((a) => {
      if (!a.taskId) return;
      if (!map[a.taskId]) map[a.taskId] = [];
      map[a.taskId].push(a);
    });
    return map;
  }, [assets]);

  useEffect(() => {
    if (chatContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 140;
      if (isNearBottom) {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [chatHistory, streamingMessage]);

  const appendPersistedChatMessage = useCallback(async (msg) => {
    chatHistoryRef.current = [...chatHistoryRef.current, msg];
    setChatHistory(chatHistoryRef.current);
    await db.chatHistory.add(msg);
  }, []);

  const clearSessionHistory = async () => {
    if (window.confirm('Deseja apagar todo o histórico de mensagens gravado no Dexie.js?')) {
      await db.chatHistory.clear();
      chatHistoryRef.current = [];
      setChatHistory([]);
    }
  };

  const fetchMcpToolsDirectly = useCallback(async () => {
    if (!config.mcpServerUrl || !config.mcpServerUrl.trim()) {
      await disconnectMcpClient(mcpClientRef.current);
      mcpClientRef.current = null;
      setMcpTools([]);
      setMcpStatus({ state: 'idle', label: 'Desconectado' });
      return;
    }

    setMcpStatus({ state: 'connecting', label: 'Conectando...' });

    try {
      await disconnectMcpClient(mcpClientRef.current);
      mcpClientRef.current = null;

      const { client, tools } = await connectMcpServer(config.mcpServerUrl);
      mcpClientRef.current = client;
      setMcpTools(tools);
      setMcpStatus({
        state: 'connected',
        label: `Conectado (${tools.length} ${tools.length === 1 ? 'tool' : 'tools'})`,
      });
    } catch (err) {
      console.warn('Falha na conexão nativa MCP via Browser:', err.message);
      setMcpTools([]);
      setMcpStatus({ state: 'error', label: `Erro: ${err.message}` });
    }
  }, [config.mcpServerUrl]);

  useEffect(() => {
    fetchMcpToolsDirectly();
  }, [fetchMcpToolsDirectly]);

  const loadVoices = useCallback(() => {
    setAvailableVoices(getAvailableVoices());
  }, []);

  useEffect(() => {
    loadVoices();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, [loadVoices]);

  const fetchRepoContent = useCallback(async () => {
    const hasRepo = Boolean(config.ghRepo && config.ghRepo.trim());
    if (!hasRepo) {
      const { agents: demoAgents, skills: demoSkills } = loadDemoAgentsAndSkills();
      setAgents(demoAgents);
      setSkills(demoSkills);
      if (demoAgents.length > 0) {
        setSelectedAgent((prev) => {
          if (!prev) return demoAgents[0];
          return demoAgents.find((a) => a.name === prev.name) || demoAgents[0];
        });
      }
      setGithubStatus({
        state: 'connected',
        label: `Modo Demo (${demoAgents.length} agentes)`,
      });
      return;
    }

    setGithubStatus({ state: 'connecting', label: 'Sincronizando...' });

    try {
      const { configured, agents: loadedAgents, skills: loadedSkills } =
        await fetchGithubAgentsAndSkills({
          ghToken: config.ghToken,
          ghRepo: config.ghRepo,
        });

      if (!configured) {
        const { agents: demoAgents, skills: demoSkills } = loadDemoAgentsAndSkills();
        setAgents(demoAgents);
        setSkills(demoSkills);
        setGithubStatus({
          state: 'connected',
          label: `Modo Demo (${demoAgents.length} agentes)`,
        });
        return;
      }

      setAgents(loadedAgents);
      setSkills(loadedSkills);
      if (loadedAgents.length > 0) {
        setSelectedAgent((prev) => {
          if (!prev) return loadedAgents[0];
          return loadedAgents.find((a) => a.name === prev.name) || loadedAgents[0];
        });
      }

      setGithubStatus({
        state: 'connected',
        label: `Conectado (${loadedAgents.length} ${loadedAgents.length === 1 ? 'agente' : 'agentes'})`,
      });
    } catch (err) {
      console.error('Erro no GitHub Fetch:', err);
      setGithubStatus({ state: 'error', label: `Erro: ${err.message}` });
    }
  }, [config.ghToken, config.ghRepo]);

  useEffect(() => {
    fetchRepoContent();
  }, [fetchRepoContent]);

  useEffect(() => {
    if (agents.length === 0) return;
    const cleanNames = agents.map((a) => a.name.replace('.md', ''));

    setDebateParticipants((prev) => {
      const valid = prev.filter((p) =>
        cleanNames.some((cn) => cn.toLowerCase() === p.toLowerCase())
      );
      const next = valid.length > 0 ? valid : cleanNames;
      localStorage.setItem('cfg_debate_participants', JSON.stringify(next));
      return next;
    });
  }, [agents]);

  const handleToggleDebateParticipant = (name) => {
    const exists = debateParticipants.some((p) => p.toLowerCase() === name.toLowerCase());
    const next = exists
      ? debateParticipants.filter((p) => p.toLowerCase() !== name.toLowerCase())
      : [...debateParticipants, name];
    setDebateParticipants(next);
    localStorage.setItem('cfg_debate_participants', JSON.stringify(next));
  };

  const handleSelectAllDebateParticipants = () => {
    const all = agents.map((a) => a.name.replace('.md', ''));
    setDebateParticipants(all);
    localStorage.setItem('cfg_debate_participants', JSON.stringify(all));
  };

  const handleTurnMessageIntoKanbanTask = (msg) => {
    const firstLine = String(msg.content || '')
      .split(/\r?\n/)
      .map((l) => l.replace(/[*_`#>]/g, '').trim())
      .find(Boolean);
    const suggestedTitle = (firstLine || `Ação de @${msg.name || 'Agente'}`).slice(0, 72);
    setEditingTask({
      isNew: true,
      title: suggestedTitle,
      description: msg.content || '',
      status: 'pending',
      assignee: null,
      priority: 'normal',
    });
    setActiveAdminTab('kanban');
  };

  const handleSetupVault = async (passphrase) => {
    const contextTerms = config.adminName ? [config.adminName] : [];
    await encryptSecretsToVault(
      { apiKey: config.apiKey || '', ghToken: config.ghToken || '' },
      passphrase,
      { enforcePolicy: true, contextTerms }
    );
    vaultPassphraseRef.current = passphrase;
    saveConfigToStorage(config);
    setIsLegacyWeakPassword(false);
    setIsFirstAccess(false);
    setIsVaultLocked(false);
    setIsUnlockModalOpen(false);
  };

  const handleUnlockVault = async (passphrase) => {
    const secrets = await decryptSecretsFromVault(passphrase);
    vaultPassphraseRef.current = passphrase;
    setConfig((prev) => ({
      ...prev,
      apiKey: secrets.apiKey,
      ghToken: secrets.ghToken,
    }));
    setTempConfig((prev) => ({
      ...prev,
      apiKey: secrets.apiKey,
      ghToken: secrets.ghToken,
    }));

    const contextTerms = config.adminName ? [config.adminName] : [];
    const assessment = evaluatePassphrase(passphrase, { contextTerms });
    const isWeak = !assessment.valid;
    setIsLegacyWeakPassword(isWeak);

    if (!isWeak && getVaultMetadata()?.isLegacyIterations) {
      encryptSecretsToVault(secrets, passphrase, { enforcePolicy: true, contextTerms }).catch(
        () => {}
      );
    }

    setIsFirstAccess(false);
    setIsVaultLocked(false);
    setIsUnlockModalOpen(false);
  };

  const handleLockVault = () => {
    vaultPassphraseRef.current = '';
    setConfig((prev) => ({ ...prev, apiKey: '', ghToken: '' }));
    setTempConfig((prev) => ({ ...prev, apiKey: '', ghToken: '' }));
    setIsLegacyWeakPassword(false);
    setIsVaultLocked(true);
    setIsConfigOpen(false);
    setIsUnlockModalOpen(true);
  };

  const handleResetVault = () => {
    removeEncryptedVault();
    clearPlaintextSecretsFromLocalStorage();
    clearSessionSecrets();
    vaultPassphraseRef.current = '';
    setConfig((prev) => ({ ...prev, apiKey: '', ghToken: '' }));
    setTempConfig((prev) => ({ ...prev, apiKey: '', ghToken: '' }));
    setIsLegacyWeakPassword(false);
    setIsVaultLocked(false);
    setIsFirstAccess(true);
    setIsUnlockModalOpen(true);
  };

  const handleSaveConfig = async (vaultOpts = {}) => {
    const hasSecretValues = Boolean(
      (tempConfig.apiKey || '').trim() || (tempConfig.ghToken || '').trim()
    );
    const hasNewPassword =
      typeof vaultOpts?.vaultPassword === 'string' && vaultOpts.vaultPassword.length > 0;
    const pass = hasNewPassword ? vaultOpts.vaultPassword : vaultPassphraseRef.current;

    if (hasEncryptedVault() || hasSecretValues || hasNewPassword) {
      if (!pass) {
        throw new Error('Crie uma senha mestra forte para salvar sua API Key ou GitHub Token.');
      }
      const hadVault = hasEncryptedVault();
      const mustEnforce = hasNewPassword || !hadVault || !isLegacyWeakPassword;
      const contextTerms = tempConfig.adminName ? [tempConfig.adminName] : [];
      await encryptSecretsToVault(
        { apiKey: tempConfig.apiKey || '', ghToken: tempConfig.ghToken || '' },
        pass,
        { enforcePolicy: mustEnforce, contextTerms }
      );
      vaultPassphraseRef.current = pass;
      if (hasNewPassword || !hadVault) {
        setIsLegacyWeakPassword(false);
      }
      setIsFirstAccess(false);
      setIsVaultLocked(false);
    }

    saveConfigToStorage(tempConfig);
    setConfig(tempConfig);
    setOpenConfigInPasswordChange(false);
    setIsConfigOpen(false);
  };

  const updateQuickConfig = (partial) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      saveConfigToStorage(next);
      setTempConfig(next);
      return next;
    });
  };

  useEffect(() => {
    let mounted = true;
    checkMicrophonePermissionState().then((state) => {
      if (mounted && state === 'granted') {
        micPermissionGrantedRef.current = true;
      }
    });

    return () => {
      mounted = false;
      clearTimeout(voiceFinalizeTimerRef.current);
      clearTimeout(voiceAutoRestartTimerRef.current);
      clearInterval(voiceDurationIntervalRef.current);
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors on unmount
      }
      recognitionRef.current = null;
    };
  }, []);

  const triggerVoiceHaptic = (pattern) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore haptics errors on unsupported devices
      }
    }
  };

  const clearVoiceTimers = () => {
    clearTimeout(voiceFinalizeTimerRef.current);
    voiceFinalizeTimerRef.current = null;
    clearTimeout(voiceAutoRestartTimerRef.current);
    voiceAutoRestartTimerRef.current = null;
    clearInterval(voiceDurationIntervalRef.current);
    voiceDurationIntervalRef.current = null;
  };

  const resetVoiceSession = () => {
    voiceSessionIdRef.current += 1;
    clearVoiceTimers();
    recognitionRef.current = null;
    voiceModeRef.current = 'idle';
    voiceHoldingRef.current = false;
    voicePointerIdRef.current = null;
    voiceCancelZoneRef.current = false;
    voiceStopRequestedRef.current = false;
    voiceCancelledRef.current = false;
    voiceAccumulatedFinalRef.current = '';
    voiceCurrentFinalRef.current = '';
    voiceCurrentInterimRef.current = '';
    voiceAutoRestartCountRef.current = 0;

    setVoiceMode('idle');
    setIsListening(false);
    setVoiceDraft({ finalText: '', interimText: '' });
    setVoiceElapsedSeconds(0);
    setVoiceCancelZone(false);
  };

  const commitAndResetVoiceSession = () => {
    const committed = mergeTranscriptSegments(
      mergeTranscriptSegments(voiceAccumulatedFinalRef.current, voiceCurrentFinalRef.current),
      voiceCurrentInterimRef.current
    );

    resetVoiceSession();

    if (committed) {
      setUserInput((prev) => mergeTranscriptSegments(prev, committed));
      triggerVoiceHaptic(12);
    } else {
      setVoiceFeedback({
        type: 'info',
        message: 'Nenhuma fala captada. Segure o microfone enquanto fala e solte ao terminar.',
      });
    }
  };

  const finishVoiceSession = () => {
    if (voiceModeRef.current === 'idle' || voiceModeRef.current === 'finalizing') return;

    voiceStopRequestedRef.current = true;
    voiceModeRef.current = 'finalizing';
    setVoiceMode('finalizing');

    clearTimeout(voiceAutoRestartTimerRef.current);
    voiceAutoRestartTimerRef.current = null;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        commitAndResetVoiceSession();
        return;
      }
      clearTimeout(voiceFinalizeTimerRef.current);
      voiceFinalizeTimerRef.current = setTimeout(() => {
        commitAndResetVoiceSession();
      }, 1000);
    } else {
      commitAndResetVoiceSession();
    }
  };

  const cancelVoiceSession = () => {
    voiceCancelledRef.current = true;
    voiceStopRequestedRef.current = true;
    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore abort errors
    }
    resetVoiceSession();
    triggerVoiceHaptic([15, 30, 15]);
  };

  const startRecognitionInstance = (sessionId) => {
    if (sessionId !== voiceSessionIdRef.current) return;

    const isSecure = typeof window !== 'undefined' ? window.isSecureContext !== false : true;
    const recognition = createSpeechRecognition({
      continuous: false,
      interimResults: true,
      onStart: () => {
        if (sessionId !== voiceSessionIdRef.current) return;
        setIsListening(true);
        setVoiceFeedback(null);
      },
      onSnapshot: (snapshot) => {
        if (sessionId !== voiceSessionIdRef.current) return;
        voiceCurrentFinalRef.current = snapshot.finalText;
        voiceCurrentInterimRef.current = snapshot.interimText;
        setVoiceDraft({
          finalText: mergeTranscriptSegments(voiceAccumulatedFinalRef.current, snapshot.finalText),
          interimText: snapshot.interimText,
        });
      },
      onError: (errorCode) => {
        if (sessionId !== voiceSessionIdRef.current) return;
        if (voiceCancelledRef.current || errorCode === 'aborted') return;

        const stillRecording =
          (voiceHoldingRef.current || voiceModeRef.current === 'locked') &&
          !voiceStopRequestedRef.current;

        if (errorCode === 'no-speech' && stillRecording) {
          return;
        }

        voiceCancelledRef.current = true;
        resetVoiceSession();
        const message = mapSpeechRecognitionError(errorCode, { isSecureContext: isSecure });
        if (message) {
          setVoiceFeedback({ type: 'error', message });
        }
      },
      onEnd: () => {
        if (sessionId !== voiceSessionIdRef.current) return;
        recognitionRef.current = null;

        if (voiceCancelledRef.current) {
          resetVoiceSession();
          return;
        }

        if (voiceStopRequestedRef.current || voiceModeRef.current === 'finalizing') {
          commitAndResetVoiceSession();
          return;
        }

        const flushed = mergeTranscriptSegments(
          voiceCurrentFinalRef.current,
          voiceCurrentInterimRef.current
        );
        if (flushed) {
          voiceAccumulatedFinalRef.current = mergeTranscriptSegments(
            voiceAccumulatedFinalRef.current,
            flushed
          );
        }
        voiceCurrentFinalRef.current = '';
        voiceCurrentInterimRef.current = '';

        const stillRecording = voiceHoldingRef.current || voiceModeRef.current === 'locked';
        if (stillRecording && voiceAutoRestartCountRef.current < 12) {
          voiceAutoRestartCountRef.current += 1;
          clearTimeout(voiceAutoRestartTimerRef.current);
          voiceAutoRestartTimerRef.current = setTimeout(() => {
            startRecognitionInstance(sessionId);
          }, 80);
          return;
        }

        commitAndResetVoiceSession();
      },
    });

    if (!recognition) {
      resetVoiceSession();
      setVoiceFeedback({
        type: 'error',
        message: mapSpeechRecognitionError('unsupported', { isSecureContext: isSecure }),
      });
      return;
    }

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (err) {
      resetVoiceSession();
      const code =
        err?.name === 'NotAllowedError'
          ? 'not-allowed'
          : err?.name === 'NotFoundError'
          ? 'audio-capture'
          : err?.name || 'start-failed';
      setVoiceFeedback({
        type: 'error',
        message: mapSpeechRecognitionError(code, { isSecureContext: isSecure }),
      });
    }
  };

  const startVoiceSession = async (initialMode = 'hold') => {
    const isSecure = typeof window !== 'undefined' ? window.isSecureContext !== false : true;
    if (!isSecure) {
      resetVoiceSession();
      setVoiceFeedback({
        type: 'error',
        message: mapSpeechRecognitionError('not-allowed', { isSecureContext: false }),
      });
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      resetVoiceSession();
      setVoiceFeedback({
        type: 'error',
        message: mapSpeechRecognitionError('unsupported', { isSecureContext: isSecure }),
      });
      return;
    }

    // Release active TTS audio focus before starting microphone capture (critical on Android Chrome)
    stopSpeaking();

    const sessionId = ++voiceSessionIdRef.current;
    voiceStopRequestedRef.current = false;
    voiceCancelledRef.current = false;
    voiceAccumulatedFinalRef.current = '';
    voiceCurrentFinalRef.current = '';
    voiceCurrentInterimRef.current = '';
    voiceAutoRestartCountRef.current = 0;
    voiceCancelZoneRef.current = false;
    voiceModeRef.current = initialMode;

    setVoiceCancelZone(false);
    setVoiceMode(initialMode);
    setVoiceDraft({ finalText: '', interimText: '' });
    setVoiceElapsedSeconds(0);
    setVoiceFeedback(null);

    if (!micPermissionGrantedRef.current) {
      const perm = await ensureMicrophonePermission();
      if (sessionId !== voiceSessionIdRef.current) return;

      if (!perm.granted) {
        resetVoiceSession();
        setVoiceFeedback({
          type: 'error',
          message: mapSpeechRecognitionError(perm.errorCode || 'not-allowed', {
            isSecureContext: isSecure,
          }),
        });
        return;
      }

      if (perm.state === 'granted') {
        micPermissionGrantedRef.current = true;
      }

      if (initialMode === 'hold' && !voiceHoldingRef.current) {
        resetVoiceSession();
        setVoiceFeedback({
          type: 'info',
          message: 'Microfone liberado! Segure o botão para falar e solte para inserir no prompt.',
        });
        return;
      }
    }

    clearInterval(voiceDurationIntervalRef.current);
    const startedAt = Date.now();
    voiceDurationIntervalRef.current = setInterval(() => {
      setVoiceElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);

    triggerVoiceHaptic(18);
    startRecognitionInstance(sessionId);
  };

  const handleMicPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (voiceModeRef.current === 'locked') {
      finishVoiceSession();
      return;
    }
    if (voiceModeRef.current !== 'idle') return;

    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }

    voicePointerIdRef.current = e.pointerId;
    voiceHoldingRef.current = true;
    voicePressStartedAtRef.current = Date.now();
    voicePointerStartXRef.current = e.clientX;
    voiceCancelZoneRef.current = false;
    startVoiceSession('hold');
  };

  const handleMicPointerMove = (e) => {
    if (
      voiceModeRef.current !== 'hold' ||
      !voiceHoldingRef.current ||
      e.pointerId !== voicePointerIdRef.current
    ) {
      return;
    }

    const shouldCancel = e.clientX - voicePointerStartXRef.current < -64;
    if (shouldCancel !== voiceCancelZoneRef.current) {
      voiceCancelZoneRef.current = shouldCancel;
      setVoiceCancelZone(shouldCancel);
      if (shouldCancel) {
        triggerVoiceHaptic(15);
      }
    }
  };

  const handleMicPointerUp = (e) => {
    if (e.pointerId !== voicePointerIdRef.current) return;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore release errors
    }

    voiceHoldingRef.current = false;
    voicePointerIdRef.current = null;

    if (voiceModeRef.current !== 'hold') return;

    if (voiceCancelZoneRef.current) {
      cancelVoiceSession();
      return;
    }

    const elapsedMs = Date.now() - voicePressStartedAtRef.current;
    if (elapsedMs < 300) {
      voiceModeRef.current = 'locked';
      setVoiceMode('locked');
      return;
    }

    finishVoiceSession();
  };

  const handleMicPointerCancel = (e) => {
    if (e.pointerId !== voicePointerIdRef.current) return;
    voiceHoldingRef.current = false;
    voicePointerIdRef.current = null;

    if (voiceModeRef.current !== 'hold') return;

    if (voiceCancelZoneRef.current) {
      cancelVoiceSession();
      return;
    }

    const hasDraft = Boolean(
      voiceAccumulatedFinalRef.current ||
        voiceCurrentFinalRef.current ||
        voiceCurrentInterimRef.current
    );
    if (hasDraft) {
      finishVoiceSession();
    } else {
      cancelVoiceSession();
    }
  };

  const handleMicKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (voiceModeRef.current === 'idle') {
        startVoiceSession('locked');
      } else {
        finishVoiceSession();
      }
    } else if (e.key === 'Escape' && voiceModeRef.current !== 'idle') {
      e.preventDefault();
      cancelVoiceSession();
    }
  };

  const triggerAgentReaction = (agentName, invokerName, emoji = '⚡') => {
    const key = agentName.toLowerCase();
    setReactions((prev) => ({
      ...prev,
      [key]: { active: true, invoker: invokerName, emoji },
    }));

    setTimeout(() => {
      setReactions((prev) => ({
        ...prev,
        [key]: { active: false, invoker: null, emoji: null },
      }));
    }, 4000);
  };

  const toggleToolInAgent = (toolName) => {
    if (!selectedAgent) return;
    const cleanName = selectedAgent.name.replace('.md', '');
    const currentTools = selectedAgent.activeTools || [];

    const newTools = currentTools.includes(toolName)
      ? currentTools.filter((t) => t !== toolName)
      : [...currentTools, toolName];

    const updatedAgent = { ...selectedAgent, activeTools: newTools };
    setSelectedAgent(updatedAgent);
    setAgents((prev) => prev.map((a) => (a.name === updatedAgent.name ? updatedAgent : a)));

    const savedToolsMap = JSON.parse(localStorage.getItem('cfg_agent_mcp_tools') || '{}');
    savedToolsMap[cleanName] = newTools;
    localStorage.setItem('cfg_agent_mcp_tools', JSON.stringify(savedToolsMap));
  };

  const addSkillToAgent = (skillName) => {
    if (!selectedAgent) return;
    if (selectedAgent.activeSkills.includes(skillName)) return;

    const cleanName = selectedAgent.name.replace('.md', '');
    const newSkills = [...selectedAgent.activeSkills, skillName];
    const updatedAgent = { ...selectedAgent, activeSkills: newSkills };

    setSelectedAgent(updatedAgent);
    setAgents((prev) => prev.map((a) => (a.name === updatedAgent.name ? updatedAgent : a)));

    const savedSkillsMap = JSON.parse(localStorage.getItem('cfg_agent_skills') || '{}');
    savedSkillsMap[cleanName] = newSkills;
    localStorage.setItem('cfg_agent_skills', JSON.stringify(savedSkillsMap));
  };

  const removeSkillFromAgent = (skillName) => {
    if (!selectedAgent) return;
    const cleanName = selectedAgent.name.replace('.md', '');
    const newSkills = selectedAgent.activeSkills.filter((s) => s !== skillName);
    const updatedAgent = { ...selectedAgent, activeSkills: newSkills };

    setSelectedAgent(updatedAgent);
    setAgents((prev) => prev.map((a) => (a.name === updatedAgent.name ? updatedAgent : a)));

    const savedSkillsMap = JSON.parse(localStorage.getItem('cfg_agent_skills') || '{}');
    savedSkillsMap[cleanName] = newSkills;
    localStorage.setItem('cfg_agent_skills', JSON.stringify(savedSkillsMap));
  };

  const updateAgentAudioParam = (param, value) => {
    if (!selectedAgent) return;
    const cleanName = selectedAgent.name.replace('.md', '');
    const val = param === 'voiceURI' ? value : parseFloat(value);
    const updatedAgent = { ...selectedAgent, [param]: val };

    setSelectedAgent(updatedAgent);
    setAgents((prev) => prev.map((a) => (a.name === updatedAgent.name ? updatedAgent : a)));

    const savedAudioParams = JSON.parse(localStorage.getItem('cfg_agents_audio') || '{}');
    savedAudioParams[cleanName] = {
      ...savedAudioParams[cleanName],
      [param]: val,
    };
    localStorage.setItem('cfg_agents_audio', JSON.stringify(savedAudioParams));
  };

  const handleVoiceTestTextChange = (value) => {
    setVoiceTestText(value);
    try {
      localStorage.setItem('cfg_voice_test_text', value);
    } catch {
      // ignore storage errors
    }
  };

  const handleTestAgentVoice = () => {
    if (isTestingVoice) {
      stopSpeaking();
      setIsTestingVoice(false);
      return;
    }
    if (!selectedAgent || !config.enableAudio) return;
    const sampleText = voiceTestText.trim() || DEFAULT_VOICE_TEST_TEXT;
    speakAgentResponse({
      agentObj: selectedAgent,
      text: sampleText,
      enableAudio: true,
      onStart: () => setIsTestingVoice(true),
      onEnd: () => setIsTestingVoice(false),
    });
  };

  useEffect(() => {
    if (!config.enableAudio && isTestingVoice) {
      stopSpeaking();
      setIsTestingVoice(false);
    }
  }, [config.enableAudio, isTestingVoice]);

  const compilePromptForAgent = useCallback(
    (agent, options = {}) =>
      compileSystemPrompt({
        agent,
        agents,
        skills,
        mcpTools,
        config,
        ...options,
      }),
    [agents, skills, mcpTools, config]
  );

  const getRandomAgent = (excludeName = null) => {
    if (agents.length === 0) return null;
    const filtered = excludeName
      ? agents.filter((a) => a.name.replace('.md', '').toLowerCase() !== excludeName.toLowerCase())
      : agents;
    const listToUse = filtered.length > 0 ? filtered : agents;
    return listToUse[Math.floor(Math.random() * listToUse.length)];
  };

  const getOrchestratorAgent = () => {
    return (
      agents.find((a) => {
        const n = a.name.toLowerCase();
        return (
          n.includes('orquestrador') ||
          n.includes('orchestrator') ||
          n.includes('maestro')
        );
      }) || agents[0]
    );
  };

  const emitStatusNotification = useCallback((task, fromStatus, toStatus, note = '') => {
    const info = notifyTaskStatusChange({
      task,
      fromStatus,
      toStatus,
      note,
      enabled: notificationsEnabledRef.current,
      onClick: (clickedTask) => {
        setActiveAdminTab('kanban');
        const latest = tasksRef.current.find((t) => t.id === clickedTask.id) || clickedTask;
        setEditingTask(latest);
      },
    });
    if (!info) return;

    const toastId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToastNotifications((prev) => [...prev.slice(-3), { id: toastId, ...info }]);
    setTimeout(() => {
      setToastNotifications((prev) => prev.filter((item) => item.id !== toastId));
    }, 4500);
  }, []);

  const handleToggleNotifications = async () => {
    const currentPerm = getNotificationPermission();
    setNotificationPermission(currentPerm);

    if (currentPerm === 'unsupported') return;
    if (currentPerm === 'denied') {
      alert(
        'As notificações estão bloqueadas para este site nas configurações do navegador. Ative-as no ícone de cadeado ao lado da URL.'
      );
      return;
    }

    if (currentPerm === 'default') {
      const nextPerm = await requestNotificationPermission();
      setNotificationPermission(nextPerm);
      if (nextPerm === 'granted') {
        setNotificationsEnabled(true);
        notificationsEnabledRef.current = true;
        localStorage.setItem('cfg_kanban_notifications', 'true');
      }
      return;
    }

    const nextEnabled = !notificationsEnabled;
    setNotificationsEnabled(nextEnabled);
    notificationsEnabledRef.current = nextEnabled;
    localStorage.setItem('cfg_kanban_notifications', String(nextEnabled));
  };

  const handleChangeQaAgent = (name) => {
    setQaAgentName(name);
    qaAgentNameRef.current = name;
    localStorage.setItem('cfg_kanban_qa_agent', name);
  };

  const handleToggleAutoQueue = () => {
    const next = !autoProcessQueue;
    if (next) {
      stopRequestedRef.current = false;
    }
    setAutoProcessQueue(next);
    autoProcessQueueRef.current = next;
    localStorage.setItem('cfg_kanban_auto_queue', String(next));
  };

  const appendTaskHistory = (existingTask, { actor, action, fromStatus, toStatus, assignee, note }) => {
    const prevHistory = Array.isArray(existingTask?.history) ? existingTask.history : [];
    const entry = {
      at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      actor: actor || 'Sistema',
      action: action || 'status',
      fromStatus: fromStatus || null,
      toStatus: toStatus || null,
      assignee: assignee !== undefined ? assignee : existingTask?.assignee || null,
      note: note || '',
    };
    return [...prevHistory, entry].slice(-30);
  };

  const addTaskToQueue = useCallback(
    async (
      title,
      addedBy = config.adminName,
      assignee = null,
      description = '',
      conversationId = null,
      turnSeq = 1,
      priority = 'normal',
      openEditModal = false,
      initialStatus = null,
      parentTaskId = null,
      extraMeta = {}
    ) => {
      if (!title.trim()) return null;
      const convId = conversationId || 'TASK-' + Date.now().toString(36);
      const isAdminTask =
        assignee && assignee.toLowerCase() === (config.adminName || 'Admin').toLowerCase();

      const resolvedStatus = initialStatus
        ? normalizeTaskStatus(initialStatus)
        : isAdminTask
        ? 'waiting'
        : 'pending';

      const newTask = {
        id: Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
        title: title.trim(),
        assignee: assignee || null,
        description: (description || '').trim(),
        conversationId: convId,
        turnSequence: turnSeq,
        status: resolvedStatus,
        priority: priority || 'normal',
        parentTaskId: parentTaskId || null,
        routineId: extraMeta.routineId || null,
        routineTitle: extraMeta.routineTitle || null,
        routineRunNumber: extraMeta.routineRunNumber || null,
        waitingForSubtasks: false,
        result: '',
        comments: [],
        qaStatus: null,
        qaNotes: '',
        qaAttempts: 0,
        qaReviewedBy: null,
        executedBy: null,
        history: [
          {
            at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            actor: addedBy || 'Sistema',
            action: 'created',
            fromStatus: null,
            toStatus: resolvedStatus,
            assignee: assignee || null,
            note: parentTaskId ? 'Sub-atividade criada' : '',
          },
        ],
        completedAt: null,
        addedBy,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      await db.tasks.put(newTask);
      const nextTasks = [...tasksRef.current, newTask];
      tasksRef.current = nextTasks;
      setTasks(nextTasks);

      if (openEditModal) {
        setEditingTask(newTask);
      }
      return newTask;
    },
    [config.adminName]
  );

  const checkAndUnblockParentTask = async (completedTaskId) => {
    const completedTask = tasksRef.current.find((t) => t.id === completedTaskId);
    if (!completedTask?.parentTaskId) return;

    const parent = tasksRef.current.find((t) => t.id === completedTask.parentTaskId);
    if (!parent || normalizeTaskStatus(parent.status) === 'completed') return;

    const siblings = tasksRef.current.filter((t) => t.parentTaskId === parent.id);
    if (siblings.length === 0) return;

    const allDone = siblings.every((s) => normalizeTaskStatus(s.status) === 'completed');
    if (!allDone) return;

    const siblingIdSet = new Set(siblings.map((s) => s.id));
    const childAssets = assetsRef.current.filter((a) => siblingIdSet.has(a.taskId));
    const assetNames = childAssets.map((a) => a.name).join(', ');
    const summaryText = `Todas as ${siblings.length} sub-atividades foram concluídas (${siblings
      .map((s) => s.title)
      .join('; ')})${assetNames ? `. Assets gerados: ${assetNames}` : ''}. Atividade principal liberada em A Fazer.`;

    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const latestParent = tasksRef.current.find((t) => t.id === parent.id) || parent;
    const nextComments = [
      ...(Array.isArray(latestParent.comments) ? latestParent.comments : []),
      {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        at: timeNow,
        author: 'Sistema',
        role: 'agent',
        text: summaryText,
      },
    ];

    const fromStatus = normalizeTaskStatus(latestParent.status);
    const nextHistory = appendTaskHistory(latestParent, {
      actor: 'Sistema',
      action: 'status',
      fromStatus,
      toStatus: 'pending',
      assignee: latestParent.assignee || null,
      note: 'Sub-atividades concluídas — liberada para finalização',
    });

    const payload = {
      status: 'pending',
      waitingForSubtasks: false,
      comments: nextComments,
      history: nextHistory,
    };
    await db.tasks.update(parent.id, payload);
    const updatedParent = { ...latestParent, ...payload };
    const nextTasks = tasksRef.current.map((t) => (t.id === parent.id ? updatedParent : t));
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    setEditingTask((curr) => (curr && curr.id === parent.id ? updatedParent : curr));

    if (fromStatus !== 'pending') {
      emitStatusNotification(
        updatedParent,
        fromStatus,
        'pending',
        'Todas as sub-atividades concluídas!'
      );
    }
  };

  const handleOpenCreateTask = (initialStatus = 'pending') => {
    setEditingTask({
      isNew: true,
      title: '',
      description: '',
      status: normalizeTaskStatus(initialStatus),
      assignee: null,
      priority: 'normal',
    });
  };

  const handleSaveTaskEdit = async (
    draftTask,
    { pendingFiles = [], runImmediately = false } = {}
  ) => {
    if (!draftTask?.title?.trim()) return;

    if (draftTask.isNew) {
      const created = await addTaskToQueue(
        draftTask.title.trim(),
        config.adminName,
        draftTask.assignee || null,
        draftTask.description || '',
        null,
        1,
        draftTask.priority || 'normal',
        false,
        draftTask.status || 'pending'
      );

      if (created && pendingFiles.length > 0) {
        for (const file of pendingFiles) {
          await handleUploadAsset(created.id, file);
        }
      }

      setEditingTask(null);
      if (runImmediately && created) {
        handleRunSingleTask(created);
      }
      return;
    }

    const existing = tasksRef.current.find((t) => t.id === draftTask.id);
    const fromStatus = existing ? normalizeTaskStatus(existing.status) : null;
    const toStatus = normalizeTaskStatus(draftTask.status);
    const assigneeChanged = existing && (existing.assignee || null) !== (draftTask.assignee || null);

    let nextHistory = Array.isArray(draftTask.history) ? draftTask.history : existing?.history || [];
    if (existing && (fromStatus !== toStatus || assigneeChanged)) {
      nextHistory = appendTaskHistory(
        { ...existing, history: nextHistory },
        {
          actor: config.adminName,
          action: fromStatus !== toStatus ? 'status' : 'reassigned',
          fromStatus,
          toStatus,
          assignee: draftTask.assignee || null,
          note: fromStatus !== toStatus ? 'Editado no modal' : 'Responsável atualizado',
        }
      );
    }

    const persisted = {
      ...draftTask,
      title: draftTask.title.trim(),
      status: toStatus,
      completedAt:
        toStatus === 'completed'
          ? draftTask.completedAt ||
            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : null,
      history: nextHistory,
    };

    await db.tasks.put(persisted);
    const nextTasks = tasksRef.current.map((t) => (t.id === persisted.id ? persisted : t));
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    setEditingTask(null);

    if (existing && fromStatus !== toStatus) {
      emitStatusNotification(persisted, fromStatus, toStatus, 'Atualizado manualmente');
    }
    if (toStatus === 'completed' && persisted.parentTaskId) {
      await checkAndUnblockParentTask(persisted.id);
    }
    if (runImmediately) {
      handleRunSingleTask(persisted);
    }
  };

  const removeTask = async (taskId) => {
    await db.tasks.delete(taskId);
    await deleteAssetsByTaskId(taskId);
    const nextTasks = tasksRef.current.filter((t) => t.id !== taskId);
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    const nextAssets = assetsRef.current.filter((a) => a.taskId !== taskId);
    assetsRef.current = nextAssets;
    setAssets(nextAssets);
  };

  const updateTaskStatus = async (
    taskId,
    newStatus,
    extraFields = {},
    { actor = 'Sistema', note = '' } = {}
  ) => {
    const existing = tasksRef.current.find((t) => t.id === taskId);
    const fromStatus = existing ? normalizeTaskStatus(existing.status) : null;
    const toStatus = normalizeTaskStatus(newStatus);
    const nextAssignee =
      extraFields.assignee !== undefined ? extraFields.assignee : existing?.assignee || null;

    const history =
      existing && (fromStatus !== toStatus || nextAssignee !== (existing.assignee || null) || note)
        ? appendTaskHistory(existing, {
            actor,
            action: fromStatus !== toStatus ? 'status' : 'update',
            fromStatus,
            toStatus,
            assignee: nextAssignee,
            note,
          })
        : existing?.history || [];

    const payload = { status: toStatus, ...extraFields, history };
    await db.tasks.update(taskId, payload);

    let updatedTaskObj = existing ? { ...existing, ...payload } : null;
    const nextTasks = tasksRef.current.map((t) => {
      if (t.id === taskId) {
        updatedTaskObj = { ...t, ...payload };
        return updatedTaskObj;
      }
      return t;
    });
    tasksRef.current = nextTasks;
    setTasks(nextTasks);

    setEditingTask((curr) => (curr && curr.id === taskId ? { ...curr, ...payload } : curr));

    if (existing && fromStatus !== toStatus && updatedTaskObj) {
      emitStatusNotification(updatedTaskObj, fromStatus, toStatus, note);
    }
    if (toStatus === 'completed' && updatedTaskObj?.parentTaskId) {
      await checkAndUnblockParentTask(taskId);
    }
  };

  const moveTaskToStatus = async (taskId, newStatus) => {
    const existing = tasksRef.current.find((t) => t.id === taskId);
    if (!existing) return;

    const toStatus = normalizeTaskStatus(newStatus);
    const extraFields =
      toStatus === 'completed'
        ? {
            completedAt:
              existing.completedAt ||
              new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          }
        : toStatus === 'qa'
        ? { completedAt: null, qaStatus: 'pending' }
        : { completedAt: null };

    await updateTaskStatus(taskId, toStatus, extraFields, {
      actor: config.adminName,
      note: 'Movido no Kanban',
    });
  };

  const handleReassignTask = async (taskId, newAssignee) => {
    const existing = tasksRef.current.find((t) => t.id === taskId);
    if (!existing) return;

    const cleanAssignee = newAssignee || null;
    const history = appendTaskHistory(existing, {
      actor: config.adminName,
      action: 'reassigned',
      fromStatus: normalizeTaskStatus(existing.status),
      toStatus: normalizeTaskStatus(existing.status),
      assignee: cleanAssignee,
      note: cleanAssignee ? `Atribuído a ${cleanAssignee}` : 'Movido para Fila Geral',
    });

    await db.tasks.update(taskId, { assignee: cleanAssignee, history });
    const nextTasks = tasksRef.current.map((t) =>
      t.id === taskId ? { ...t, assignee: cleanAssignee, history } : t
    );
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
  };

  const handleUploadAsset = async (taskId, file) => {
    const saved = await saveUploadedFileAsAsset(taskId, file, config.adminName);
    const nextAssets = [...assetsRef.current, saved];
    assetsRef.current = nextAssets;
    setAssets(nextAssets);
  };

  const handleDeleteAsset = async (assetId) => {
    await deleteAssetById(assetId);
    const nextAssets = assetsRef.current.filter((a) => a.id !== assetId);
    assetsRef.current = nextAssets;
    setAssets(nextAssets);
  };

  const addTaskComment = async (taskId, { author, role = 'admin', text }) => {
    const cleanText = String(text || '').trim();
    if (!cleanText) return;
    const existing = tasksRef.current.find((t) => t.id === taskId);
    if (!existing) return;

    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      author: author || config.adminName,
      role,
      text: cleanText,
    };
    const nextComments = [...(Array.isArray(existing.comments) ? existing.comments : []), entry];
    await db.tasks.update(taskId, { comments: nextComments });

    const nextTasks = tasksRef.current.map((t) =>
      t.id === taskId ? { ...t, comments: nextComments } : t
    );
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    setEditingTask((curr) => (curr && curr.id === taskId ? { ...curr, comments: nextComments } : curr));
  };

  const handleAddAdminComment = async (taskId, text) => {
    await addTaskComment(taskId, { author: config.adminName, role: 'admin', text });
  };

  const handleSaveResultAsAsset = async (task) => {
    if (!task?.result) return;
    const saved = await saveAssetToDB({
      taskId: task.id,
      name: `${slugifyFilename(task.title)}-entrega.md`,
      contentOrBlob: task.result,
      mimeType: 'text/markdown;charset=utf-8',
      createdBy: task.executedBy || config.adminName,
    });
    const nextAssets = [...assetsRef.current, saved];
    assetsRef.current = nextAssets;
    setAssets(nextAssets);
  };

  const importTasksToDB = async (importedList) => {
    const sanitized = importedList
      .filter((item) => item && typeof item.title === 'string' && item.title.trim())
      .map((item) => {
        const mapped = normalizeTaskStatus(item.status);
        return {
          id: item.id || Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
          title: item.title.trim(),
          assignee: item.assignee || null,
          description: item.description || '',
          conversationId: item.conversationId || 'TASK-' + Date.now().toString(36),
          turnSequence: item.turnSequence || 1,
          status: mapped === 'in_progress' ? 'pending' : mapped,
          priority: ['high', 'normal', 'low'].includes(item.priority) ? item.priority : 'normal',
          parentTaskId: item.parentTaskId || null,
          waitingForSubtasks: Boolean(item.waitingForSubtasks),
          result: item.result || '',
          comments: Array.isArray(item.comments) ? item.comments : [],
          qaStatus: item.qaStatus || null,
          qaNotes: item.qaNotes || '',
          qaAttempts: item.qaAttempts || 0,
          qaReviewedBy: item.qaReviewedBy || null,
          executedBy: item.executedBy || null,
          history: Array.isArray(item.history) ? item.history : [],
          addedBy: item.addedBy || config.adminName,
          createdAt:
            item.createdAt ||
            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          completedAt: item.completedAt || null,
        };
      });

    if (sanitized.length === 0) return;
    await db.tasks.bulkPut(sanitized);
    const refreshed = await db.tasks.toArray();
    tasksRef.current = refreshed;
    setTasks(refreshed);
  };

  const clearCompletedTasks = async () => {
    const completedIds = tasksRef.current.filter((t) => t.status === 'completed').map((t) => t.id);
    if (completedIds.length === 0) return;
    if (!window.confirm(`Deseja remover ${completedIds.length} tarefa(s) concluída(s)?`)) return;
    await db.tasks.bulkDelete(completedIds);
    await deleteAssetsByTaskIds(completedIds);
    const nextTasks = tasksRef.current.filter((t) => t.status !== 'completed');
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    const idSet = new Set(completedIds);
    const nextAssets = assetsRef.current.filter((a) => !idSet.has(a.taskId));
    assetsRef.current = nextAssets;
    setAssets(nextAssets);
  };

  const stopAllExecutions = () => {
    stopRequestedRef.current = true;

    activeAbortControllersRef.current.forEach((ctrl) => ctrl.abort());
    activeAbortControllersRef.current.clear();
    setPrefetchingAgent(null);

    setIsAutoLooping(false);
    isAutoLoopRef.current = false;

    setIsProcessingQueue(false);
    isProcessingQueueRef.current = false;

    activeTaskIdsRef.current.clear();
    setActiveTaskCount(0);

    setAutoProcessQueue(false);
    autoProcessQueueRef.current = false;
    localStorage.setItem('cfg_kanban_auto_queue', 'false');

    setStreamingMessage(null);
    setLoading(false);
    setActiveAgentName(null);
    setDebateStage(0);

    stopSpeaking();
    setSpeakingAgent(null);
  };

  const generateAgentResponse = async ({
    targetAgent = null,
    customHistory = null,
    hopCount = 0,
    isDebateMode = false,
    participantAgents = null,
    disableAudio = false,
    strictConversationIsolation = false,
    openProblemSolving = false,
    currentDebateStage = 0,
    conversationId = null,
    turnSeq = 1,
    maxDebateTurns = config.maxDebateTurns || 3,
    silentBackground = false,
    accumulatedToolLogs = [],
  }) => {
    if (hopCount > 8 || stopRequestedRef.current) return null;

    const agentToRun = targetAgent || selectedAgent || getRandomAgent(lastSpokenAgentName);
    if (!agentToRun || !config.apiUrl) return null;

    const agentName = agentToRun.name.replace('.md', '');
    if (!silentBackground) {
      setLoading(true);
      setActiveAgentName(agentName);
      setLastSpokenAgentName(agentName);
    }

    const currentWorkingHistory = customHistory ? [...customHistory] : [...chatHistoryRef.current];

    const filteredHistory = conversationId
      ? currentWorkingHistory.filter((m) =>
          strictConversationIsolation
            ? m.conversationId === conversationId
            : !m.conversationId || m.conversationId === conversationId
        )
      : currentWorkingHistory;

    const windowSize = config.slidingWindowSize || 10;
    const boundedHistory = filteredHistory.slice(-windowSize);

    const systemPromptContent = compilePromptForAgent(agentToRun, {
      isDebate: isDebateMode,
      participantAgents,
      disableAudio,
      openProblemSolving,
      currentStage: currentDebateStage,
      maxTurns: maxDebateTurns,
    });
    const openAiTools = formatMcpToolsForOpenAI(agentToRun.activeTools, mcpTools);

    const controller = new AbortController();
    activeAbortControllersRef.current.add(controller);

    try {
      const result = await invokeAgentLLM({
        config,
        systemPrompt: systemPromptContent,
        boundedHistory,
        agentName,
        openAiTools,
        signal: controller.signal,
        onToken: silentBackground
          ? undefined
          : (partialContent) => {
              const cleanPartial = partialContent
                .replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, '')
                .trim();
              if (cleanPartial) {
                setStreamingMessage({ name: agentName, content: cleanPartial });
              }
            },
      });

      if (!silentBackground) {
        setStreamingMessage(null);
      }

      if (controller.signal.aborted || stopRequestedRef.current) {
        return null;
      }

      let detectedTools = [];
      if (result.toolCalls && result.toolCalls.length > 0) {
        detectedTools = result.toolCalls.map((tc) => ({
          name: tc.name,
          args: typeof tc.args === 'string' ? JSON.parse(tc.args) : tc.args,
        }));
      } else if (result.content) {
        detectedTools = extractAllToolCalls(result.content, agentToRun.activeTools);
      }

      if (detectedTools.length > 0 && mcpClientRef.current) {
        const accumulatedToolHistory = [...currentWorkingHistory];
        const nextToolLogs = [...accumulatedToolLogs];
        let currentSeq = turnSeq;

        for (const tool of detectedTools) {
          if (controller.signal.aborted || stopRequestedRef.current) return null;

          const { name: toolName, args: toolArgs } = tool;
          if (!silentBackground) {
            const statusMsg = {
              role: 'assistant',
              name: 'Sistema MCP',
              content: `⚙️ *Executando \`${toolName}\`...*`,
            };
            setChatHistory((prev) => [...prev, statusMsg]);
          }

          try {
            const resultText = await callMcpTool(mcpClientRef.current, toolName, toolArgs);
            const toolResultMsg = {
              role: 'user',
              name: 'Sistema MCP',
              content: `📥 **[Resultado da Ferramenta ${toolName}]:**\n${resultText}`,
              conversationId,
              turnSeq: currentSeq + 1,
              timestamp: Date.now(),
            };

            accumulatedToolHistory.push(toolResultMsg);
            if (silentBackground) {
              nextToolLogs.push(toolResultMsg);
            } else {
              await appendPersistedChatMessage(toolResultMsg);
            }
            currentSeq += 2;
          } catch (toolErr) {
            console.error(`Erro ao executar ${toolName}:`, toolErr);
            const errorResultMsg = {
              role: 'user',
              name: 'Sistema MCP',
              content: `❌ **[Erro na Ferramenta ${toolName}]:** ${toolErr.message}`,
              conversationId,
              turnSeq: currentSeq + 1,
              timestamp: Date.now(),
            };
            accumulatedToolHistory.push(errorResultMsg);
            if (silentBackground) {
              nextToolLogs.push(errorResultMsg);
            } else {
              await appendPersistedChatMessage(errorResultMsg);
            }
          }
        }

        return await generateAgentResponse({
          targetAgent: agentToRun,
          customHistory: accumulatedToolHistory,
          hopCount: hopCount + 1,
          isDebateMode,
          participantAgents,
          disableAudio,
          strictConversationIsolation,
          openProblemSolving,
          currentDebateStage,
          conversationId,
          turnSeq: currentSeq,
          maxDebateTurns,
          silentBackground,
          accumulatedToolLogs: nextToolLogs,
        });
      }

      const rawResponseText = result.content || '';
      const shouldFinishDecision = /\[DECISAO_FINAL\]/i.test(rawResponseText);

      const cleanBotMessage = rawResponseText
        .replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, '')
        .replace(/\[DECISAO_FINAL\]/gi, '')
        .trim();

      if (!cleanBotMessage) {
        return null;
      }

      const firstMentionedAgent =
        extractMentionsInOrder(cleanBotMessage, agentName, agents, config.adminName)[0]?.name.replace(
          '.md',
          ''
        ) || null;
      const isFinished = cleanBotMessage.includes('[CONVERSATION_FINISHED]');

      return {
        text: cleanBotMessage,
        agentName,
        agentObj: agentToRun,
        mentionedAgentName: firstMentionedAgent,
        isFinished,
        shouldFinishDecision,
        toolLogMessages: accumulatedToolLogs,
      };
    } catch (err) {
      if (!silentBackground) {
        setStreamingMessage(null);
      }

      if (
        err.name === 'AbortError' ||
        err.name === 'APIUserAbortError' ||
        controller.signal.aborted ||
        stopRequestedRef.current
      ) {
        console.log(`[generateAgentResponse] Requisição cancelada para @${agentName}`);
        return null;
      }

      console.error('Erro na API de Chat:', err);
      if (silentBackground) {
        return { error: err.message, agentName };
      }

      const errorMsg = {
        role: 'assistant',
        name: 'Sistema',
        content: `⚠️ Erro: ${err.message}`,
        timestamp: Date.now(),
      };
      await appendPersistedChatMessage(errorMsg);

      setIsAutoLooping(false);
      isAutoLoopRef.current = false;
      setDebateStage(0);
      return null;
    } finally {
      activeAbortControllersRef.current.delete(controller);
      if (!silentBackground) {
        setStreamingMessage(null);
        setLoading(false);
        setActiveAgentName(null);
      }
    }
  };

  const presentAgentResponse = async ({
    generated,
    conversationId = null,
    turnSeq = 1,
    isDebateMode = false,
    disableAudio = false,
    skipTaskExtraction = false,
  }) => {
    const { agentName, agentObj, text, toolLogMessages = [] } = generated;
    setLastSpokenAgentName(agentName);

    for (const logMsg of toolLogMessages) {
      await appendPersistedChatMessage(logMsg);
    }

    const newMsg = {
      role: 'assistant',
      name: agentName,
      content: text,
      conversationId,
      turnSeq,
      timestamp: Date.now(),
    };
    await appendPersistedChatMessage(newMsg);

    if (!skipTaskExtraction && !(isDebateMode && !isAutoLoopRef.current)) {
      const extractedTasks = extractTasksFromText(text, agentName);
      for (const taskData of extractedTasks) {
        await addTaskToQueue(
          taskData.title,
          `Agente @${agentName}`,
          taskData.assignee,
          taskData.description,
          conversationId,
          turnSeq + 1
        );
      }

      const mentions = text.match(/@([a-zA-Z0-9_-]+)/g);
      if (mentions) {
        mentions.forEach((m) => {
          const citedName = m.replace('@', '');
          if (citedName.toLowerCase() !== agentName.toLowerCase()) {
            triggerAgentReaction(citedName, agentName, '❓');
          }
        });
      }
    }

    const speechPromise = speakAgentResponse({
      agentObj,
      text,
      enableAudio: !disableAudio && config.enableAudio,
      onStart: (name) => setSpeakingAgent(name),
      onEnd: () => setSpeakingAgent(null),
    });

    return { speechPromise };
  };

  const runAgentTurn = async (
    targetAgent = null,
    customHistory = null,
    hopCount = 0,
    isDebateMode = false,
    currentDebateStage = 0,
    conversationId = null,
    turnSeq = 1,
    maxDebateTurns = config.maxDebateTurns || 3,
    extraOptions = {}
  ) => {
    const {
      disableAudio = false,
      strictConversationIsolation = false,
      skipTaskExtraction = false,
      participantAgents = null,
    } = extraOptions;

    const generated = await generateAgentResponse({
      targetAgent,
      customHistory,
      hopCount,
      isDebateMode,
      participantAgents,
      disableAudio,
      strictConversationIsolation,
      currentDebateStage,
      conversationId,
      turnSeq,
      maxDebateTurns,
      silentBackground: false,
    });

    if (!generated || generated.error) return null;
    if (isDebateMode && !isAutoLoopRef.current) return null;

    const { speechPromise } = await presentAgentResponse({
      generated,
      conversationId,
      turnSeq,
      isDebateMode,
      disableAudio,
      skipTaskExtraction,
    });
    await speechPromise;

    return {
      text: generated.text,
      agentName: generated.agentName,
      mentionedAgentName: generated.mentionedAgentName,
      isFinished: generated.isFinished,
    };
  };

  const startBackgroundPrefetch = ({
    nextAgent,
    history,
    isDebateMode,
    participantAgents = null,
    openProblemSolving = false,
    nextStage,
    conversationId,
    turnSeq,
    maxDebateTurns,
  }) => {
    const nextName = nextAgent.name.replace('.md', '');
    setPrefetchingAgent(nextName);
    const entry = { agent: nextAgent, agentName: nextName, resolved: false, promise: null };
    entry.promise = generateAgentResponse({
      targetAgent: nextAgent,
      customHistory: history,
      hopCount: 0,
      isDebateMode,
      participantAgents,
      openProblemSolving,
      currentDebateStage: nextStage,
      conversationId,
      turnSeq,
      maxDebateTurns,
      silentBackground: true,
    }).finally(() => {
      entry.resolved = true;
      setPrefetchingAgent((curr) => (curr === nextName ? null : curr));
    });
    return entry;
  };

  const resolvePrefetchedOrGenerate = async ({
    prefetched,
    targetAgent,
    history,
    isDebateMode,
    participantAgents = null,
    openProblemSolving = false,
    currentStage,
    conversationId,
    turnSeq,
    maxDebateTurns,
  }) => {
    if (prefetched) {
      if (!prefetched.resolved) {
        setLoading(true);
        setActiveAgentName(prefetched.agentName);
      }
      const generated = await prefetched.promise;
      setPrefetchingAgent(null);
      setLoading(false);
      setActiveAgentName(null);

      if (generated?.error) {
        await appendPersistedChatMessage({
          role: 'assistant',
          name: 'Sistema',
          content: `⚠️ Erro: ${generated.error}`,
          timestamp: Date.now(),
        });
        return null;
      }
      return generated;
    }

    return await generateAgentResponse({
      targetAgent,
      customHistory: history,
      hopCount: 0,
      isDebateMode,
      participantAgents,
      openProblemSolving,
      currentDebateStage: currentStage,
      conversationId,
      turnSeq,
      maxDebateTurns,
      silentBackground: false,
    });
  };

  const waitInterruptibleMs = async (ms, checkActive = () => true) => {
    const step = 50;
    for (let elapsed = 0; elapsed < ms; elapsed += step) {
      if (stopRequestedRef.current || !checkActive()) break;
      await new Promise((r) => setTimeout(r, step));
    }
  };

  const handleSingleStep = async () => {
    stopRequestedRef.current = false;
    await runAgentTurn();
  };

  const handleSendMessage = async () => {
    if (!userInput.trim() || loading || speakingAgent) return;

    stopRequestedRef.current = false;
    const text = userInput.trim();
    setUserInput('');
    setDebateTopic(text);

    const convId = 'CONV-' + Date.now().toString(36);
    const userMsg = {
      role: 'user',
      name: config.adminName,
      content: text,
      conversationId: convId,
      turnSeq: 1,
      timestamp: Date.now(),
    };

    let currentHistory = [...chatHistoryRef.current, userMsg];
    await appendPersistedChatMessage(userMsg);

    const rawUserMentions = text.match(/@([a-zA-Z0-9_-]+)/g) || [];
    const userMentionedClean = rawUserMentions.map((m) => m.replace('@', '').toLowerCase().trim());

    let currentAgent = null;
    if (userMentionedClean.length > 0) {
      currentAgent = agents.find(
        (a) => a.name.replace('.md', '').toLowerCase().trim() === userMentionedClean[0]
      );
    }
    if (!currentAgent) {
      currentAgent = selectedAgent || getOrchestratorAgent();
    }

    let turnSeqCounter = 2;
    let maxChainHops = 12;
    const pendingAgentQueue = [];
    let prefetched = null;

    try {
      while (currentAgent && maxChainHops > 0 && !stopRequestedRef.current) {
        maxChainHops--;
        const currentCleanName = currentAgent.name.replace('.md', '').toLowerCase().trim();

        const generated = await resolvePrefetchedOrGenerate({
          prefetched,
          targetAgent: currentAgent,
          history: currentHistory,
          isDebateMode: false,
          currentStage: 0,
          conversationId: convId,
          turnSeq: turnSeqCounter,
          maxDebateTurns: config.maxDebateTurns || 3,
        });
        prefetched = null;

        if (!generated || stopRequestedRef.current) break;

        currentHistory = [
          ...currentHistory,
          {
            role: 'assistant',
            name: generated.agentName,
            content: generated.text,
            conversationId: convId,
            turnSeq: turnSeqCounter,
          },
        ];

        const thisTurnSeq = turnSeqCounter;
        turnSeqCounter++;

        const { speechPromise } = await presentAgentResponse({
          generated,
          conversationId: convId,
          turnSeq: thisTurnSeq,
          isDebateMode: false,
        });

        let nextAgent = null;
        if (!generated.isFinished && maxChainHops > 0) {
          const mentionedInText = extractMentionsInOrder(
            generated.text,
            currentCleanName,
            agents,
            config.adminName
          );
          mentionedInText.forEach((agentObj) => {
            if (!pendingAgentQueue.some((a) => a.name === agentObj.name)) {
              pendingAgentQueue.push(agentObj);
            }
          });
          if (pendingAgentQueue.length > 0) {
            nextAgent = pendingAgentQueue.shift();
          }
        }

        if (config.enableAudio && nextAgent && !stopRequestedRef.current) {
          prefetched = startBackgroundPrefetch({
            nextAgent,
            history: currentHistory,
            isDebateMode: false,
            nextStage: 0,
            conversationId: convId,
            turnSeq: turnSeqCounter,
            maxDebateTurns: config.maxDebateTurns || 3,
          });
        }

        await speechPromise;

        if (nextAgent && !stopRequestedRef.current) {
          currentAgent = nextAgent;
          await waitInterruptibleMs(config.enableAudio ? 250 : 600);
        } else {
          break;
        }
      }
    } catch (err) {
      console.error('Erro no encadeamento de mensagens:', err);
    } finally {
      setPrefetchingAgent(null);
      setLoading(false);
    }
  };

  const handleStartDebate = async (overrides = null) => {
    if (isAutoLooping) {
      stopAllExecutions();
      return;
    }

    stopRequestedRef.current = false;
    const isOpenProblem = Boolean(overrides?.openProblemSolving);
    const topicText = (
      overrides?.topicText !== undefined ? overrides.topicText : userInput
    ).trim();

    const activeParticipants = isOpenProblem
      ? agents
      : (() => {
          const selectedNames = overrides?.participantNames || debateParticipants;
          const matched = agents.filter((a) =>
            selectedNames.some((n) => n.toLowerCase() === a.name.replace('.md', '').toLowerCase())
          );
          return matched.length > 0 ? matched : agents;
        })();

    if (activeParticipants.length === 0) {
      alert('Nenhum agente disponível para iniciar a discussão.');
      return;
    }

    const requestedMaxTurns = overrides?.maxTurns || config.maxDebateTurns || 3;
    const maxTurns = isOpenProblem
      ? Math.max(requestedMaxTurns, Math.min(12, Math.max(6, activeParticipants.length * 2)))
      : requestedMaxTurns;

    setUserInput('');
    if (topicText) {
      setDebateTopic(topicText);
    }

    setIsAutoLooping(true);
    isAutoLoopRef.current = true;

    let currentStage = 1;
    setDebateStage(currentStage);

    const convId = 'DEBATE-' + Date.now().toString(36);

    const rawUserMentions = topicText.match(/@([a-zA-Z0-9_-]+)/g) || [];
    const userMentionedClean = rawUserMentions.map((m) => m.replace('@', '').toLowerCase().trim());

    let currentAgent = null;
    if (userMentionedClean.length > 0) {
      currentAgent = activeParticipants.find(
        (a) => a.name.replace('.md', '').toLowerCase().trim() === userMentionedClean[0]
      );
    }
    if (!currentAgent) {
      currentAgent = isOpenProblem
        ? getOrchestratorAgent()
        : (selectedAgent &&
            activeParticipants.find((a) => a.name === selectedAgent.name)) ||
          activeParticipants[0];
    }

    let currentHistory = [...chatHistoryRef.current];

    if (topicText) {
      const allTags = activeParticipants.map((a) => `@${a.name.replace('.md', '')}`).join(', ');
      const topicMsg = {
        role: 'user',
        name: config.adminName,
        content: isOpenProblem
          ? `⚡ Debate Aberto de Resolução (${allTags}): ${topicText}`
          : `💬 Tema do debate (${allTags}): ${topicText}`,
        conversationId: convId,
        turnSeq: 1,
        timestamp: Date.now(),
      };
      currentHistory = [...currentHistory, topicMsg];
      await appendPersistedChatMessage(topicMsg);
    }

    let turnSeqCounter = 2;
    const pendingAgentQueue = [];
    const spokenCounts = {};
    let prefetched = null;

    while (isAutoLoopRef.current && currentStage <= maxTurns && currentAgent && !stopRequestedRef.current) {
      setDebateStage(currentStage);

      if (!isAutoLoopRef.current || stopRequestedRef.current) break;

      const generated = await resolvePrefetchedOrGenerate({
        prefetched,
        targetAgent: currentAgent,
        history: currentHistory,
        isDebateMode: true,
        participantAgents: activeParticipants,
        openProblemSolving: isOpenProblem,
        currentStage,
        conversationId: convId,
        turnSeq: turnSeqCounter,
        maxDebateTurns: maxTurns,
      });
      prefetched = null;

      if (!generated || !isAutoLoopRef.current || stopRequestedRef.current) break;

      const spokenKey = generated.agentName.toLowerCase().trim();
      spokenCounts[spokenKey] = (spokenCounts[spokenKey] || 0) + 1;

      currentHistory = [
        ...currentHistory,
        {
          role: 'assistant',
          name: generated.agentName,
          content: generated.text,
          conversationId: convId,
          turnSeq: turnSeqCounter,
        },
      ];

      const thisTurnSeq = turnSeqCounter;
      turnSeqCounter++;

      const { speechPromise } = await presentAgentResponse({
        generated,
        conversationId: convId,
        turnSeq: thisTurnSeq,
        isDebateMode: true,
      });

      if (isOpenProblem && generated.shouldFinishDecision) {
        await speechPromise;
        break;
      }

      const nextStage = currentStage + 1;
      const nextAgent =
        nextStage <= maxTurns
          ? pickNextDebateSpeaker({
              agents: activeParticipants,
              currentAgent,
              lastMessageText: generated.text,
              adminName: config.adminName,
              spokenCounts,
              pendingQueue: pendingAgentQueue,
            })
          : null;

      if (
        config.enableAudio &&
        nextAgent &&
        nextStage <= maxTurns &&
        isAutoLoopRef.current &&
        !stopRequestedRef.current
      ) {
        prefetched = startBackgroundPrefetch({
          nextAgent,
          history: currentHistory,
          isDebateMode: true,
          participantAgents: activeParticipants,
          openProblemSolving: isOpenProblem,
          nextStage,
          conversationId: convId,
          turnSeq: turnSeqCounter,
          maxDebateTurns: maxTurns,
        });
      }

      await speechPromise;

      if (!isAutoLoopRef.current || stopRequestedRef.current) break;

      currentAgent = nextAgent;
      currentStage = nextStage;

      await waitInterruptibleMs(config.enableAudio ? 250 : 600, () => isAutoLoopRef.current);
    }

    stopAllExecutions();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (userInput.trim() && !loading) {
        handleSendMessage();
      }
    }
  };

  const resolveAssigneeName = (rawTarget) => {
    const cleaned = String(rawTarget || '')
      .replace(/^@/, '')
      .trim()
      .toLowerCase();
    if (!cleaned) return null;

    const adminName = config.adminName || 'Admin';
    if (cleaned === adminName.toLowerCase() || cleaned === 'admin') {
      return adminName;
    }

    const matchedAgent = agents.find((a) => {
      const n = a.name.replace('.md', '').toLowerCase();
      return n === cleaned || n.includes(cleaned);
    });
    return matchedAgent ? matchedAgent.name.replace('.md', '') : rawTarget.replace(/^@/, '').trim();
  };

  const mapDirectiveStatus = (rawStatus) => {
    const key = String(rawStatus || '').trim().toUpperCase();
    if (key === 'AGUARDANDO' || key === 'WAITING') return 'waiting';
    if (key === 'A_FAZER' || key === 'PENDING') return 'pending';
    if (key === 'QA' || key === 'QUALIDADE') return 'qa';
    if (key === 'CONCLUIDA' || key === 'COMPLETED') return 'completed';
    return null;
  };

  const getMaxTaskConcurrency = () =>
    config.allowParallelTasks ? Math.max(2, Math.min(4, config.maxParallelTasks || 2)) : 1;

  const hasOpenSubtasks = (taskId) =>
    tasksRef.current.some(
      (child) =>
        child.parentTaskId === taskId && normalizeTaskStatus(child.status) !== 'completed'
    );

  const executeTaskById = async (task, { checkQueueActive = false } = {}) => {
    const maxConc = getMaxTaskConcurrency();
    if (activeTaskIdsRef.current.has(task.id) || activeTaskIdsRef.current.size >= maxConc) {
      return false;
    }
    activeTaskIdsRef.current.add(task.id);
    setActiveTaskCount(activeTaskIdsRef.current.size);
    stopRequestedRef.current = false;

    const previousStatus = normalizeTaskStatus(task.status);
    const fallbackStatus = previousStatus === 'in_progress' ? 'pending' : previousStatus;

    try {
      await updateTaskStatus(
        task.id,
        'in_progress',
        { qaStatus: task.qaStatus || null },
        {
          actor: task.assignee ? `@${task.assignee}` : 'Fila',
          note: 'Execução iniciada',
        }
      );

      let assignedAgent = null;
      if (task.assignee) {
        assignedAgent = agents.find(
          (a) => a.name.replace('.md', '').toLowerCase().trim() === task.assignee.toLowerCase().trim()
        );
      }
      let currentAgent = assignedAgent || getOrchestratorAgent();

      if (!currentAgent) {
        await updateTaskStatus(task.id, fallbackStatus, {}, { actor: 'Sistema', note: 'Nenhum agente disponível' });
        return false;
      }

      const availableRoster = [
        `${config.adminName} (Admin)`,
        ...agents.map((a) => `@${a.name.replace('.md', '')}`),
      ].join(', ');

      const taskComments = Array.isArray(task.comments) ? task.comments : [];
      const commentsText =
        taskComments.length > 0
          ? taskComments
              .map((c) => `- [${c.at || ''}] ${c.author}: ${c.text}`)
              .join('\n')
          : task.qaNotes
          ? `- [QA anterior] ${task.qaNotes}`
          : 'Nenhum comentário anterior.';

      let existingAssets = [];
      try {
        existingAssets = await db.assets.where('taskId').equals(task.id).toArray();
      } catch {
        existingAssets = assetsRef.current.filter((a) => a.taskId === task.id);
      }
      const { summaryText: existingAssetsSummary, contentBlocksText: existingAssetsContent } =
        await buildAssetsPromptContext(existingAssets, {
          maxCharsPerAsset: 16000,
          maxTotalChars: 24000,
        });
      const existingAssetsText =
        existingAssets.length > 0 ? existingAssetsSummary : 'Nenhum asset pré-existente.';
      const existingAssetsContentBlock = existingAssetsContent
        ? `\n\n**Conteúdo dos arquivos de texto/Markdown já anexados no card (use como base se estiver refinando ou revisando):**\n${existingAssetsContent}`
        : '';

      const completedSubtasks = tasksRef.current.filter(
        (t) => t.parentTaskId === task.id && normalizeTaskStatus(t.status) === 'completed'
      );
      let completedSubtasksBlock = '';
      if (completedSubtasks.length > 0) {
        const subLines = completedSubtasks.map((sub) => {
          const subAssets = assetsRef.current
            .filter((a) => a.taskId === sub.id)
            .map((a) => a.name)
            .join(', ');
          return `### Sub-atividade: "${sub.title}" (${sub.assignee || 'Agente'})\n${
            sub.result || 'Sem resultado textual.'
          }${subAssets ? `\nAssets gerados: ${subAssets}` : ''}`;
        });
        completedSubtasksBlock = `\n\n**🔗 Insumos das Sub-atividades Concluídas (use para finalizar esta atividade principal):**\n${subLines.join(
          '\n\n'
        )}`;
      }

      const orchestratorAgentObj = getOrchestratorAgent();
      const orchCleanName = orchestratorAgentObj
        ? orchestratorAgentObj.name.replace('.md', '')
        : 'orquestrador';
      const isCurrentOrchestrator =
        currentAgent.name.replace('.md', '').toLowerCase() === orchCleanName.toLowerCase();

      const dependencyInstructions = !task.parentTaskId
        ? isCurrentOrchestrator
          ? `\n5. Se esta tarefa exigir insumos prévios fora do escopo atual, divida-a criando sub-atividades com \`[SUBTAREFA: Título | ASSIGNEE: @agente | DESC: Instruções objetivas]\` — a atividade principal ficará aguardando e só será retomada quando todas as sub-atividades concluírem.`
          : `\n5. Se precisar de insumos fora do escopo desta tarefa antes de concluir, explique o que falta e inclua \`[PRECISA_INSUMOS: resumo do que falta]\` para encaminhar ao Orquestrador (@${orchCleanName}), que criará as sub-atividades necessárias.`
        : '';

      const promptText = `📋 **EXECUÇÃO DE ATIVIDADE KANBAN** (ID: ${task.id} — Contexto Isolado / Sem Áudio):\n**Título:** "${task.title}"\n**Descrição / O que é esperado:**\n${task.description || 'Sem descrição adicional.'}\n\n**Comentários anteriores no card (baseie-se neles se houver ajustes ou contexto):**\n${commentsText}\n\n**Assets atuais no card:**\n${existingAssetsText}${existingAssetsContentBlock}${completedSubtasksBlock}\n\n**Regras de Entrega e Comentário no Card:**\n1. Considere APENAS os insumos desta atividade (não utilize contexto de outras conversas).\n2. Se a atividade pedir geração de arquivo/asset (HTML, código, JSON, CSV, SVG, Markdown, etc.), coloque \`[ASSET: nome-do-arquivo.ext]\` na linha anterior ao bloco de código (ou \`\`\`file:nome-do-arquivo.ext) e encerre com \`[/ASSET]\` logo após o conteúdo:\n[ASSET: nome-do-arquivo.ext]\n\`\`\`file:nome-do-arquivo.ext\n...conteúdo...\n\`\`\`\n[/ASSET]\n3. Ao final, adicione um comentário curto e objetivo para o próprio card resumindo o que atuou/concluiu e quais arquivos criou (sem escrever um livro):\n\`[COMENTARIO: resumo objetivo do que foi feito e arquivos criados]\`\n4. Se outra pessoa precisar atuar antes do QA (disponíveis: ${availableRoster}), inclua \`[REPASSAR: nome]\` e, opcionalmente, \`[STATUS: AGUARDANDO]\` ou \`[STATUS: A_FAZER]\`. Caso contrário, seguirá para **Qualidade (QA)**.${dependencyInstructions}`;

      const convId = 'TASK-' + task.id;
      const promptMsg = {
        role: 'user',
        name: 'Sistema Kanban',
        content: promptText,
        conversationId: convId,
        turnSeq: 1,
        timestamp: Date.now(),
      };

      // Strictly isolated context: start ONLY from this card's promptMsg, while still logging to main chat for visibility
      let currentHistory = [promptMsg];
      await appendPersistedChatMessage(promptMsg);

      let turnSeqCounter = 2;
      const pendingAgentQueue = [];
      let maxTaskChainHops = 5;
      let finalResultText = '';
      let lastAgentName = currentAgent.name.replace('.md', '');
      const collectedOutputs = [];

      while (
        currentAgent &&
        maxTaskChainHops > 0 &&
        !stopRequestedRef.current &&
        (!checkQueueActive || isProcessingQueueRef.current)
      ) {
        maxTaskChainHops--;

        const result = await runAgentTurn(
          currentAgent,
          currentHistory,
          0,
          false,
          0,
          convId,
          turnSeqCounter,
          config.maxDebateTurns || 3,
          {
            disableAudio: true,
            strictConversationIsolation: true,
            skipTaskExtraction: true,
          }
        );

        if (!result || stopRequestedRef.current || (checkQueueActive && !isProcessingQueueRef.current)) {
          break;
        }

        finalResultText = result.text;
        lastAgentName = result.agentName;
        collectedOutputs.push(result.text);

        currentHistory = [
          ...currentHistory,
          {
            role: 'assistant',
            name: result.agentName,
            content: result.text,
            conversationId: convId,
            turnSeq: turnSeqCounter,
          },
        ];

        turnSeqCounter++;

        const mentionedInText = extractMentionsInOrder(
          result.text,
          currentAgent.name.replace('.md', ''),
          agents,
          config.adminName
        );
        mentionedInText.forEach((agentObj) => {
          if (!pendingAgentQueue.some((a) => a.name === agentObj.name)) {
            pendingAgentQueue.push(agentObj);
          }
        });

        if (pendingAgentQueue.length > 0) {
          currentAgent = pendingAgentQueue.shift();
          await new Promise((r) => setTimeout(r, 400));
        } else {
          break;
        }
      }

      if (!stopRequestedRef.current && (!checkQueueActive || isProcessingQueueRef.current)) {
        const fullOutput = collectedOutputs.join('\n\n');
        const repassarMatch = finalResultText.match(/\[REPASSAR:\s*@?([a-zA-Z0-9_.\-\s]+)\]/i);
        const statusMatch = finalResultText.match(
          /\[STATUS:\s*(AGUARDANDO|WAITING|A_FAZER|PENDING|QA|QUALIDADE|CONCLUIDA|COMPLETED)\]/i
        );
        const commentMatch = finalResultText.match(/\[COMENTARIO:\s*([\s\S]*?)\]/i);
        const needsInputsMatch = finalResultText.match(/\[PRECISA_INSUMOS:\s*([\s\S]*?)\]/i);

        const extractedAssets = extractAssetsFromText(fullOutput, {
          taskTitle: task.title,
          taskDescription: task.description,
        });
        const newlySavedAssets = [];
        for (const candidate of extractedAssets) {
          const saved = await saveAssetToDB({
            taskId: task.id,
            name: candidate.name,
            contentOrBlob: candidate.contentOrBlob,
            mimeType: candidate.mimeType,
            createdBy: `@${lastAgentName}`,
          });
          newlySavedAssets.push(saved);
        }
        if (newlySavedAssets.length > 0) {
          const nextAssets = [...assetsRef.current, ...newlySavedAssets];
          assetsRef.current = nextAssets;
          setAssets(nextAssets);
        }

        // Spawn linked sub-tasks only if this is a top-level task
        const createdSubtaskTitles = [];
        if (!task.parentTaskId) {
          const rawSubtasks = [
            ...extractSubtasksFromText(fullOutput, lastAgentName),
            ...extractTasksFromText(fullOutput, lastAgentName),
          ];
          const existingChildTitles = new Set(
            tasksRef.current
              .filter((t) => t.parentTaskId === task.id)
              .map((t) => t.title.toLowerCase().trim())
          );

          for (const sub of rawSubtasks) {
            const subKey = sub.title.toLowerCase().trim();
            if (!subKey || existingChildTitles.has(subKey)) continue;
            existingChildTitles.add(subKey);

            const resolvedSubAssignee = sub.assignee ? resolveAssigneeName(sub.assignee) : null;
            const createdChild = await addTaskToQueue(
              sub.title,
              `Orquestrado de "${task.title}" (@${lastAgentName})`,
              resolvedSubAssignee,
              sub.description,
              null,
              1,
              task.priority || 'normal',
              false,
              'pending',
              task.id
            );
            if (createdChild) {
              createdSubtaskTitles.push(createdChild.title);
            }
          }
        }

        const cleanedResult = finalResultText
          .replace(/\[REPASSAR:\s*[^\]]+\]/gi, '')
          .replace(/\[STATUS:\s*[^\]]+\]/gi, '')
          .replace(/\[COMENTARIO:\s*[\s\S]*?\]/gi, '')
          .replace(/\[PRECISA_INSUMOS:\s*[\s\S]*?\]/gi, '')
          .replace(/(?<!`)\[(?:SUBTAREFA|TAREFA):\s*[^\]]+\](?!`)/gi, '')
          .trim();

        const createdAssetList = newlySavedAssets.map((a) => a.name).join(', ');
        let cardCommentText = commentMatch ? commentMatch[1].trim() : '';
        if (!cardCommentText) {
          const snippet = (cleanedResult || finalResultText)
            .replace(/```[\s\S]*?```/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 240);
          cardCommentText = snippet || 'Atividade executada.';
          if (createdAssetList) {
            cardCommentText += ` Arquivo(s) criado(s): ${createdAssetList}.`;
          }
        } else if (
          createdAssetList &&
          !newlySavedAssets.some((a) => cardCommentText.toLowerCase().includes(a.name.toLowerCase()))
        ) {
          cardCommentText += ` (Arquivo(s): ${createdAssetList})`;
        }

        if (createdSubtaskTitles.length > 0) {
          cardCommentText = `${cardCommentText} Sub-atividades criadas: ${createdSubtaskTitles.join(
            '; '
          )}.`;
        } else if (needsInputsMatch) {
          cardCommentText = `${cardCommentText} Insumos solicitados ao Orquestrador: ${needsInputsMatch[1].trim()}`;
        }

        const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const latestCard = tasksRef.current.find((t) => t.id === task.id) || task;
        const nextComments = [
          ...(Array.isArray(latestCard.comments) ? latestCard.comments : []),
          {
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
            at: timeNow,
            author: `@${lastAgentName}`,
            role: 'agent',
            text: cardCommentText,
          },
        ];

        const explicitStatus = statusMatch ? mapDirectiveStatus(statusMatch[1]) : null;
        let nextAssignee = task.assignee || null;
        let nextStatus = explicitStatus || 'qa';
        let waitingForSubtasks = false;
        let note =
          newlySavedAssets.length > 0
            ? `Entregue para Qualidade (${newlySavedAssets.length} asset(s))`
            : 'Entregue para Qualidade';

        if (createdSubtaskTitles.length > 0) {
          nextStatus = 'waiting';
          waitingForSubtasks = true;
          note = `Aguardando ${createdSubtaskTitles.length} sub-atividade(s)`;
        } else if (needsInputsMatch) {
          nextAssignee = orchCleanName;
          nextStatus = 'pending';
          note = `Falta de insumos — encaminhado ao Orquestrador (@${orchCleanName})`;
        } else if (repassarMatch) {
          const resolved = resolveAssigneeName(repassarMatch[1]);
          if (resolved) {
            nextAssignee = resolved;
            nextStatus = explicitStatus || 'waiting';
            note = `Repassado por @${lastAgentName} para ${resolved}`;
          }
        } else if (nextStatus === 'completed') {
          note = 'Concluída na execução';
        }

        await updateTaskStatus(
          task.id,
          nextStatus,
          {
            assignee: nextAssignee,
            waitingForSubtasks,
            result: cleanedResult || finalResultText,
            comments: nextComments,
            executedBy: `@${lastAgentName}`,
            qaStatus: nextStatus === 'qa' ? 'pending' : task.qaStatus || null,
            completedAt: nextStatus === 'completed' ? timeNow : null,
          },
          { actor: `@${lastAgentName}`, note }
        );
        return true;
      }

      await updateTaskStatus(task.id, fallbackStatus, {}, { actor: 'Sistema', note: 'Execução interrompida' });
      return false;
    } catch (err) {
      console.error('Erro na execução da tarefa:', err);
      await updateTaskStatus(task.id, fallbackStatus, {}, { actor: 'Sistema', note: `Erro: ${err.message}` });
      return false;
    } finally {
      activeTaskIdsRef.current.delete(task.id);
      setActiveTaskCount(activeTaskIdsRef.current.size);
    }
  };

  const runQaForTask = async (task) => {
    const maxConc = getMaxTaskConcurrency();
    if (
      activeTaskIdsRef.current.has(task.id) ||
      activeTaskIdsRef.current.size >= maxConc ||
      Boolean(speakingAgent) ||
      isAutoLooping
    ) {
      return false;
    }
    const preferredQa =
      (qaAgentNameRef.current &&
        agents.find(
          (a) => a.name.replace('.md', '').toLowerCase() === qaAgentNameRef.current.toLowerCase()
        )) ||
      (task.assignee &&
        agents.find(
          (a) => a.name.replace('.md', '').toLowerCase() === task.assignee.toLowerCase()
        )) ||
      getOrchestratorAgent();

    if (!preferredQa) return false;

    activeTaskIdsRef.current.add(task.id);
    setActiveTaskCount(activeTaskIdsRef.current.size);
    stopRequestedRef.current = false;
    const qaName = preferredQa.name.replace('.md', '');

    try {
      await updateTaskStatus(
        task.id,
        'qa',
        { qaStatus: 'running' },
        { actor: `@${qaName}`, note: 'Iniciando análise de Qualidade (QA)' }
      );

      let taskAssets = [];
      try {
        taskAssets = await db.assets.where('taskId').equals(task.id).toArray();
      } catch {
        taskAssets = assetsRef.current.filter((a) => a.taskId === task.id);
      }
      const { summaryText: assetSummary, contentBlocksText: assetContentBlocks } =
        await buildAssetsPromptContext(taskAssets, {
          maxCharsPerAsset: 18000,
          maxTotalChars: 28000,
        });

      const taskComments = Array.isArray(task.comments) ? task.comments : [];
      const commentsSummary =
        taskComments.length > 0
          ? taskComments.map((c) => `- [${c.at || ''}] ${c.author}: ${c.text}`).join('\n')
          : 'Nenhum comentário registrado.';

      const assetContentSection = assetContentBlocks
        ? `\n\n**Conteúdo real dos arquivos de texto/Markdown anexados (inspecione diretamente este conteúdo para validar a entrega):**\n${assetContentBlocks}`
        : '';

      const qaPrompt = `🔍 **AUDITORIA DE QUALIDADE (QA)** (ID: ${task.id} — Contexto Isolado / Sem Áudio):\n**Título:** "${task.title}"\n**O que foi pedido:** ${task.description || 'Sem instruções adicionais'}\n\n**Comentários no card:**\n${commentsSummary}\n\n**Resultado entregue:**\n${task.result || 'Sem texto de resultado registrado.'}\n\n**Assets anexados no card:**\n${assetSummary}${assetContentSection}\n\n**Notas técnicas do sistema Kanban para o QA:**\n- A tag \`[COMENTARIO: ...]\` é um comando interno do Kanban que o sistema extrai automaticamente para a seção **Comentários no card** e remove do **Resultado entregue**; portanto, valide se existe comentário de conclusão em **Comentários no card** e NÃO exija a tag literal \`[COMENTARIO: ...]\` no texto ou no arquivo final.\n- Arquivos de imagem listados em **Assets anexados no card** (ex.: \`.png\`, \`.jpg\`) são anexos binários já presentes no card; valide se os nomes exatos aparecem referenciados nos pontos esperados (ex.: nome.png) dentro do arquivo de texto/Markdown ou resultado entregue.\n- NÃO utilize \`[COMENTARIO: ...]\` na sua resposta de QA.\n\nAnalise objetivamente apenas os insumos desta atividade e dê seu veredito encerrando obrigatoriamente com UMA das três tags:\n- \`[QA: APROVADO]\` se a atividade cumpriu o esperado;\n- \`[QA: REPROVADO]\` se falhou ou faltou algo que o orquestrador/time de agentes deve corrigir ou refazer;\n- \`[QA: REPROVADO_ADMIN]\` se a falha depende de decisão, informação, acesso ou interação manual do Admin (${config.adminName}).`;

      const convId = 'QA-' + task.id;
      const qaPromptMsg = {
        role: 'user',
        name: 'Sistema QA',
        content: qaPrompt,
        conversationId: convId,
        turnSeq: 1,
        timestamp: Date.now(),
      };

      const historyForQa = [qaPromptMsg];
      await appendPersistedChatMessage(qaPromptMsg);

      const qaResult = await runAgentTurn(
        preferredQa,
        historyForQa,
        0,
        false,
        0,
        convId,
        2,
        config.maxDebateTurns || 3,
        {
          disableAudio: true,
          strictConversationIsolation: true,
          skipTaskExtraction: true,
        }
      );

      if (!qaResult || stopRequestedRef.current) {
        await updateTaskStatus(task.id, 'qa', { qaStatus: 'pending' }, { actor: 'Sistema', note: 'QA interrompido' });
        return false;
      }

      const rawQa = qaResult.text || '';
      const needsAdmin =
        /\[QA:\s*REPROVADO_ADMIN\]/i.test(rawQa) || /\[PRECISA_ADMIN\]/i.test(rawQa);
      const isApproved =
        /\[QA:\s*APROVADO\]/i.test(rawQa) &&
        !/\[QA:\s*REPROVADO(_ADMIN)?\]/i.test(rawQa) &&
        !needsAdmin;
      const cleanQaNotes =
        rawQa
          .replace(/\[QA:\s*(APROVADO|REPROVADO_ADMIN|REPROVADO)\]|\[PRECISA_ADMIN\]/gi, '')
          .replace(/\[COMENTARIO:\s*[\s\S]*?\]/gi, '')
          .trim() || rawQa;

      const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const latestCard = tasksRef.current.find((t) => t.id === task.id) || task;
      const nextComments = [
        ...(Array.isArray(latestCard.comments) ? latestCard.comments : []),
        {
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          at: timeNow,
          author: `@${qaName} (QA)`,
          role: 'qa',
          text: cleanQaNotes,
        },
      ];

      if (isApproved) {
        await updateTaskStatus(
          task.id,
          'completed',
          {
            qaStatus: 'approved',
            qaNotes: cleanQaNotes,
            comments: nextComments,
            qaReviewedBy: `@${qaName}`,
            completedAt: timeNow,
          },
          { actor: `@${qaName}`, note: 'Aprovado em Qualidade' }
        );
      } else if (needsAdmin) {
        await updateTaskStatus(
          task.id,
          'waiting',
          {
            assignee: config.adminName,
            qaStatus: 'rejected',
            qaNotes: cleanQaNotes,
            comments: nextComments,
            qaReviewedBy: `@${qaName}`,
            qaAttempts: (task.qaAttempts || 0) + 1,
            completedAt: null,
          },
          {
            actor: `@${qaName}`,
            note: `Reprovado em QA — requer ação manual de ${config.adminName} (Admin)`,
          }
        );
      } else {
        const nextAttempts = (task.qaAttempts || 0) + 1;
        const orchAgent = getOrchestratorAgent();
        const orchName = orchAgent ? orchAgent.name.replace('.md', '') : null;
        const hitLimit = nextAttempts >= 2;
        const targetStatus = hitLimit ? 'waiting' : 'pending';
        const targetAssignee = hitLimit ? config.adminName : orchName || task.assignee || null;
        const note = hitLimit
          ? `Reprovado em QA (${nextAttempts}x) — atribuído a ${config.adminName} (Admin)`
          : targetAssignee
          ? `Reprovado em QA — atribuído ao Orquestrador (@${targetAssignee})`
          : 'Reprovado em QA — devolvido para ajustes';

        await updateTaskStatus(
          task.id,
          targetStatus,
          {
            assignee: targetAssignee,
            qaStatus: 'rejected',
            qaNotes: cleanQaNotes,
            comments: nextComments,
            qaReviewedBy: `@${qaName}`,
            qaAttempts: nextAttempts,
            completedAt: null,
          },
          { actor: `@${qaName}`, note }
        );
      }
      return true;
    } catch (err) {
      console.error('Erro na auditoria de QA:', err);
      await updateTaskStatus(task.id, 'qa', { qaStatus: 'pending' }, { actor: 'Sistema', note: `Erro no QA: ${err.message}` });
      return false;
    } finally {
      activeTaskIdsRef.current.delete(task.id);
      setActiveTaskCount(activeTaskIdsRef.current.size);
    }
  };

  const handleApproveQa = async (task) => {
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    await updateTaskStatus(
      task.id,
      'completed',
      {
        qaStatus: 'approved',
        qaReviewedBy: config.adminName,
        completedAt: timeNow,
      },
      { actor: config.adminName, note: 'Aprovado manualmente em QA' }
    );
  };

  const handleRejectQa = async (task) => {
    const orchAgent = getOrchestratorAgent();
    const orchName = orchAgent ? orchAgent.name.replace('.md', '') : null;
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const latestCard = tasksRef.current.find((t) => t.id === task.id) || task;
    const nextComments = [
      ...(Array.isArray(latestCard.comments) ? latestCard.comments : []),
      {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        at: timeNow,
        author: config.adminName,
        role: 'admin',
        text: orchName
          ? `Devolvido manualmente do QA para @${orchName} ajustar.`
          : 'Devolvido manualmente do QA para ajustes.',
      },
    ];

    await updateTaskStatus(
      task.id,
      'pending',
      {
        assignee: orchName || task.assignee || null,
        qaStatus: 'rejected',
        comments: nextComments,
        qaReviewedBy: config.adminName,
        completedAt: null,
      },
      {
        actor: config.adminName,
        note: orchName
          ? `Devolvido manualmente para Orquestrador (@${orchName})`
          : 'Devolvido manualmente do QA',
      }
    );
  };

  const processNextTaskInQueue = async (forceStart = false) => {
    const maxConc = getMaxTaskConcurrency();
    if (activeTaskIdsRef.current.size >= maxConc) return;

    if (!forceStart && !isProcessingQueueRef.current) {
      setIsProcessingQueue(false);
      isProcessingQueueRef.current = false;
      return;
    }

    const adminLower = (config.adminName || 'Admin').toLowerCase();
    const prioOrder = { high: 0, normal: 1, low: 2 };

    const eligibleTasks = tasksRef.current
      .filter(
        (t) =>
          normalizeTaskStatus(t.status) === 'pending' &&
          !activeTaskIdsRef.current.has(t.id) &&
          !hasOpenSubtasks(t.id) &&
          (!t.assignee || t.assignee.toLowerCase() !== adminLower)
      )
      .sort((a, b) => (prioOrder[a.priority || 'normal'] ?? 1) - (prioOrder[b.priority || 'normal'] ?? 1));

    if (eligibleTasks.length === 0) {
      if (activeTaskIdsRef.current.size === 0) {
        setIsProcessingQueue(false);
        isProcessingQueueRef.current = false;
      }
      return;
    }

    const availableSlots = Math.max(1, maxConc - activeTaskIdsRef.current.size);
    const batch = eligibleTasks.slice(0, availableSlots);
    await Promise.all(batch.map((t) => executeTaskById(t, { checkQueueActive: true })));

    if (isProcessingQueueRef.current && !stopRequestedRef.current) {
      setTimeout(() => {
        processNextTaskInQueue();
      }, 800);
    }
  };

  useEffect(() => {
    if (!autoProcessQueue || agents.length === 0) return;
    const maxConc = getMaxTaskConcurrency();
    if (
      activeTaskIdsRef.current.size >= maxConc ||
      Boolean(speakingAgent) ||
      isAutoLooping ||
      isProcessingQueue ||
      stopRequestedRef.current ||
      (loading && activeTaskIdsRef.current.size === 0)
    ) {
      return;
    }

    const adminLower = (config.adminName || 'Admin').toLowerCase();
    const prioOrder = { high: 0, normal: 1, low: 2 };

    const nextPending = tasks
      .filter(
        (t) =>
          normalizeTaskStatus(t.status) === 'pending' &&
          !activeTaskIdsRef.current.has(t.id) &&
          !hasOpenSubtasks(t.id) &&
          (!t.assignee || t.assignee.toLowerCase() !== adminLower)
      )
      .sort((a, b) => (prioOrder[a.priority || 'normal'] ?? 1) - (prioOrder[b.priority || 'normal'] ?? 1))[0];

    if (nextPending) {
      const timer = setTimeout(() => {
        if (
          autoProcessQueueRef.current &&
          activeTaskIdsRef.current.size < getMaxTaskConcurrency() &&
          !stopRequestedRef.current
        ) {
          executeTaskById(nextPending, { checkQueueActive: false });
        }
      }, 700);
      return () => clearTimeout(timer);
    }

    const hasConfiguredQa =
      qaAgentName &&
      agents.some((a) => a.name.replace('.md', '').toLowerCase() === qaAgentName.toLowerCase());

    if (hasConfiguredQa) {
      const nextQaTask = tasks.find(
        (t) =>
          normalizeTaskStatus(t.status) === 'qa' &&
          !activeTaskIdsRef.current.has(t.id) &&
          t.qaStatus !== 'running' &&
          t.qaStatus !== 'approved' &&
          t.qaStatus !== 'rejected'
      );
      if (nextQaTask) {
        const timer = setTimeout(() => {
          if (
            autoProcessQueueRef.current &&
            activeTaskIdsRef.current.size < getMaxTaskConcurrency() &&
            !stopRequestedRef.current
          ) {
            runQaForTask(nextQaTask);
          }
        }, 900);
        return () => clearTimeout(timer);
      }
    }
  }, [
    autoProcessQueue,
    tasks,
    activeTaskCount,
    loading,
    speakingAgent,
    isAutoLooping,
    isProcessingQueue,
    agents,
    qaAgentName,
    config.allowParallelTasks,
    config.maxParallelTasks,
  ]);

  const handleRunSingleTask = async (task) => {
    const maxConc = getMaxTaskConcurrency();
    if (
      activeTaskIdsRef.current.size >= maxConc ||
      Boolean(speakingAgent) ||
      isAutoLooping ||
      (loading && activeTaskIdsRef.current.size === 0)
    ) {
      return;
    }
    await executeTaskById(task, { checkQueueActive: false });
  };

  const handleSaveRoutine = async (draft) => {
    const nowMs = Date.now();
    const id =
      draft.id ||
      'RTN-' + nowMs.toString(36) + Math.random().toString(36).substring(2, 5);
    const baseRoutine = {
      ...draft,
      id,
      createdAt: draft.createdAt || nowMs,
      runCount: draft.runCount || 0,
    };
    const nextRunAt = computeNextRunAt(baseRoutine, nowMs);
    const expired = isRoutineExpired(baseRoutine, nowMs) || (baseRoutine.enabled && nextRunAt === null);
    const finalRoutine = {
      ...baseRoutine,
      enabled: expired ? false : Boolean(baseRoutine.enabled),
      nextRunAt: expired ? null : nextRunAt,
    };
    finalRoutine.status = resolveRoutineStatus(finalRoutine, nowMs);

    await db.routines.put(finalRoutine);
    const exists = routinesRef.current.some((r) => r.id === finalRoutine.id);
    const nextList = exists
      ? routinesRef.current.map((r) => (r.id === finalRoutine.id ? finalRoutine : r))
      : [finalRoutine, ...routinesRef.current];
    routinesRef.current = nextList;
    setRoutines(nextList);
    setSelectedRoutineId(finalRoutine.id);
    setEditingRoutine(null);
  };

  const handleToggleRoutine = async (routineId) => {
    const routine = routinesRef.current.find((r) => r.id === routineId);
    if (!routine) return;

    const nowMs = Date.now();
    const nextEnabled = !routine.enabled;
    if (nextEnabled && isRoutineExpired(routine, nowMs)) {
      alert('Esta rotina atingiu a data de término ou o limite máximo de execuções. Edite o período para reativá-la.');
      setEditingRoutine(routine);
      return;
    }

    const candidate = { ...routine, enabled: nextEnabled };
    const nextRunAt = computeNextRunAt(candidate, nowMs);
    if (nextEnabled && nextRunAt === null) {
      alert('Nenhum horário futuro disponível dentro do período configurado. Edite o período para reativá-la.');
      setEditingRoutine(routine);
      return;
    }

    const updated = {
      ...candidate,
      nextRunAt,
    };
    updated.status = resolveRoutineStatus(updated, nowMs);
    await db.routines.put(updated);
    const nextList = routinesRef.current.map((r) => (r.id === updated.id ? updated : r));
    routinesRef.current = nextList;
    setRoutines(nextList);
  };

  const handleDeleteRoutine = async (routineId) => {
    const routine = routinesRef.current.find((r) => r.id === routineId);
    if (!routine) return;
    if (
      !window.confirm(
        `Deseja excluir a rotina "${routine.title}"? (Os cards já gerados no Kanban serão mantidos.)`
      )
    ) {
      return;
    }
    await db.routines.delete(routineId);
    const nextList = routinesRef.current.filter((r) => r.id !== routineId);
    routinesRef.current = nextList;
    setRoutines(nextList);
    if (selectedRoutineId === routineId) {
      setSelectedRoutineId(nextList[0]?.id || null);
    }
  };

  const triggerRoutineExecution = async (routine, { manual = false } = {}) => {
    if (!routine) return null;
    const nowMs = Date.now();

    if (!manual && routine.preventOverlap) {
      const hasOpenTask = tasksRef.current.some(
        (t) => t.routineId === routine.id && normalizeTaskStatus(t.status) !== 'completed'
      );
      if (hasOpenTask) {
        const nextCandidate = computeNextRunAt(routine, nowMs);
        const expired = isRoutineExpired(routine, nowMs) || (routine.enabled && nextCandidate === null);
        const skippedRoutine = {
          ...routine,
          enabled: expired ? false : routine.enabled,
          nextRunAt: expired ? null : nextCandidate,
        };
        skippedRoutine.status = resolveRoutineStatus(skippedRoutine, nowMs);
        await db.routines.put(skippedRoutine);
        const nextList = routinesRef.current.map((r) =>
          r.id === skippedRoutine.id ? skippedRoutine : r
        );
        routinesRef.current = nextList;
        setRoutines(nextList);
        return null;
      }
    }

    const completedForRoutine = tasksRef.current
      .filter((t) => t.routineId === routine.id && normalizeTaskStatus(t.status) === 'completed')
      .sort((a, b) => (b.routineRunNumber || 0) - (a.routineRunNumber || 0));
    const lastCompletedTask = completedForRoutine[0] || null;

    const nextRunNumber = (routine.runCount || 0) + 1;
    const stamp = formatShortDateTime(nowMs);
    const taskTitle = `[${stamp}] ${routine.title} (#${nextRunNumber})`;
    const promptBody = renderRoutinePrompt(routine, {
      runNumber: nextRunNumber,
      lastCompletedTask,
      now: new Date(nowMs),
    });

    const createdTask = await addTaskToQueue(
      taskTitle,
      `Rotina: ${routine.title}`,
      routine.assignee || null,
      promptBody,
      `ROUTINE-${routine.id}-${nextRunNumber}`,
      1,
      routine.priority || 'normal',
      false,
      null,
      null,
      {
        routineId: routine.id,
        routineTitle: routine.title,
        routineRunNumber: nextRunNumber,
      }
    );

    const updatedBase = {
      ...routine,
      runCount: nextRunNumber,
      lastRunAt: nowMs,
    };
    const nextCandidate = computeNextRunAt(updatedBase, nowMs);
    const expired =
      isRoutineExpired(updatedBase, nowMs) || (updatedBase.enabled && nextCandidate === null);
    const updatedRoutine = {
      ...updatedBase,
      enabled: expired ? false : updatedBase.enabled,
      nextRunAt: expired ? null : nextCandidate,
    };
    updatedRoutine.status = resolveRoutineStatus(updatedRoutine, nowMs);

    await db.routines.put(updatedRoutine);
    const nextList = routinesRef.current.map((r) =>
      r.id === updatedRoutine.id ? updatedRoutine : r
    );
    routinesRef.current = nextList;
    setRoutines(nextList);

    if (createdTask) {
      const toastId = `routine-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
      setToastNotifications((prev) => [
        ...prev.slice(-3),
        {
          id: toastId,
          taskId: createdTask.id,
          title: `⏰ Rotina executada (#${nextRunNumber})`,
          body: taskTitle,
        },
      ]);
      setTimeout(() => {
        setToastNotifications((prev) => prev.filter((item) => item.id !== toastId));
      }, 5000);

      if (routine.autoRunTask && !autoProcessQueueRef.current) {
        handleRunSingleTask(createdTask);
      }
    }

    return createdTask;
  };

  const handleConsolidateRoutine = async (routine) => {
    if (!routine) return;
    const completed = tasksRef.current
      .filter((t) => t.routineId === routine.id && normalizeTaskStatus(t.status) === 'completed')
      .sort((a, b) => (a.routineRunNumber || 0) - (b.routineRunNumber || 0));
    if (completed.length === 0) return;

    const entries = completed.map((t, idx) => {
      const res = String(t.result || 'Sem resultado registrado.').trim();
      const snippet = res.length > 1800 ? res.slice(0, 1800) + '\n... [truncado]' : res;
      return `### Execução ${t.routineRunNumber ? `#${t.routineRunNumber}` : idx + 1} — ${t.title} (${
        t.completedAt || t.createdAt || ''
      })\n${snippet}`;
    });

    const consolidationDesc = `Consolide as ${completed.length} análises concluídas da rotina **"${
      routine.title
    }"**, destacando evolução ao longo do período, principais padrões identificados, mudanças críticas e recomendações finais.\n\n${entries.join(
      '\n\n---\n\n'
    )}`;

    await addTaskToQueue(
      `📊 Consolidação: ${routine.title} (${completed.length} execuções)`,
      `Rotina: ${routine.title}`,
      routine.assignee || null,
      consolidationDesc,
      `ROUTINE-CONSOLIDATE-${routine.id}-${Date.now().toString(36)}`,
      1,
      routine.priority || 'normal',
      true,
      null,
      null,
      {
        routineId: routine.id,
        routineTitle: routine.title,
        routineRunNumber: null,
      }
    );
    setActiveAdminTab('kanban');
  };

  const checkDueRoutines = async () => {
    if (!routinesLoadedRef.current || !tasksLoadedRef.current) return;
    const nowMs = Date.now();
    const snapshot = [...routinesRef.current];

    for (const r of snapshot) {
      if (!r.enabled) continue;

      if (isRoutineExpired(r, nowMs)) {
        const expiredRoutine = {
          ...r,
          enabled: false,
          nextRunAt: null,
          status: 'completed',
        };
        await db.routines.put(expiredRoutine);
        const nextList = routinesRef.current.map((item) =>
          item.id === expiredRoutine.id ? expiredRoutine : item
        );
        routinesRef.current = nextList;
        setRoutines(nextList);
        continue;
      }

      if (r.nextRunAt && r.nextRunAt <= nowMs) {
        if (!acquireRoutineRunLock(r.id)) continue;

        if (nowMs - r.nextRunAt > 2 * 60 * 1000 && !r.catchUpOnOpen) {
          const nextCandidate = computeNextRunAt(r, nowMs);
          const expired = nextCandidate === null;
          const advanced = {
            ...r,
            enabled: expired ? false : r.enabled,
            nextRunAt: expired ? null : nextCandidate,
          };
          advanced.status = resolveRoutineStatus(advanced, nowMs);
          await db.routines.put(advanced);
          const nextList = routinesRef.current.map((item) =>
            item.id === advanced.id ? advanced : item
          );
          routinesRef.current = nextList;
          setRoutines(nextList);
          continue;
        }

        await triggerRoutineExecution(r, { manual: false });
      }
    }
  };

  checkDueRoutinesRef.current = checkDueRoutines;

  useEffect(() => {
    const stopWorker = createRoutineTickerWorker(15000, () => {
      checkDueRoutinesRef.current?.();
    });
    const catchUpTimer = setTimeout(() => {
      checkDueRoutinesRef.current?.();
    }, 1500);

    return () => {
      stopWorker();
      clearTimeout(catchUpTimer);
    };
  }, []);

  const toggleQueueProcessing = () => {
    if (isProcessingQueue) {
      setIsProcessingQueue(false);
      isProcessingQueueRef.current = false;
    } else {
      setIsProcessingQueue(true);
      isProcessingQueueRef.current = true;
      processNextTaskInQueue(true);
    }
  };

  const exportChatMarkdown = () => {
    if (chatHistory.length === 0) return;
    const mdContent = chatHistory
      .map((m) => `### ${m.name || m.role} (Conv: ${m.conversationId || 'N/A'})\n${m.content}\n\n---`)
      .join('\n\n');

    const blob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat-export-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pendingTasksCount = tasks.filter(
    (t) => normalizeTaskStatus(t.status) !== 'completed'
  ).length;

  const activeRoutinesCount = routines.filter((r) => {
    const st = resolveRoutineStatus(r);
    return st === 'active' || st === 'scheduled';
  }).length;

  return (
    <div className="fixed inset-0 pt-[env(safe-area-inset-top)] flex flex-col bg-surface-canvas text-slate-100 overflow-hidden overflow-x-hidden font-sans">
      {/* 1. TOPO DA APLICAÇÃO */}
      <header className="min-h-12 py-1.5 md:py-0 md:h-12 bg-surface-panel border-b border-slate-800/80 px-2.5 sm:px-4 flex flex-wrap md:flex-nowrap items-center justify-between shrink-0 gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <BrandLogo className="w-7 h-7 rounded-lg shadow-lg shadow-purple-900/30 shrink-0" />
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-bold text-slate-100 leading-none truncate">
              Central de Agentes
            </h1>
            <span className="hidden sm:block text-[0.6875rem] text-emerald-400 font-mono">
              Open Source • Multi-Agent Hub
            </span>
          </div>
        </div>

        <nav className="order-3 w-full md:order-none md:w-auto flex items-center gap-1 bg-surface-sunken p-1 rounded-lg border border-slate-800/80">
          <button
            onClick={() => setActiveAdminTab('chat')}
            className={`flex-1 md:flex-none justify-center px-2 sm:px-3 py-1.5 sm:py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1 whitespace-nowrap ${
              activeAdminTab === 'chat'
                ? 'bg-purple-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>💬</span>
            <span className="sm:hidden">Chat</span>
            <span className="hidden sm:inline">Mesa / Chat</span>
          </button>
          <button
            onClick={() => setActiveAdminTab('kanban')}
            className={`flex-1 md:flex-none justify-center px-2 sm:px-3 py-1.5 sm:py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminTab === 'kanban'
                ? 'bg-amber-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>📋 Kanban</span>
            {pendingTasksCount > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[0.6875rem] font-mono ${
                  activeAdminTab === 'kanban'
                    ? 'bg-black/30 text-white'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {pendingTasksCount}
              </span>
            )}
            {(isProcessingQueue || autoProcessQueue) && (
              <span
                className={`w-1.5 h-1.5 rounded-full animate-ping ${
                  isProcessingQueue ? 'bg-emerald-400' : 'bg-amber-300'
                }`}
              />
            )}
          </button>
          <button
            onClick={() => setActiveAdminTab('routines')}
            className={`flex-1 md:flex-none justify-center px-2 sm:px-3 py-1.5 sm:py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminTab === 'routines'
                ? 'bg-cyan-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>⏰ Rotinas</span>
            {activeRoutinesCount > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[0.6875rem] font-mono ${
                  activeAdminTab === 'routines'
                    ? 'bg-black/30 text-white'
                    : 'bg-cyan-500/20 text-cyan-300'
                }`}
              >
                {activeRoutinesCount}
              </span>
            )}
            {activeRoutinesCount > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden xl:flex items-center gap-2">
            <button
              onClick={clearSessionHistory}
              title="Limpar banco de dados local"
              className="flex items-center gap-1.5 px-2.5 py-1 bg-red-950/40 hover:bg-red-900/60 border border-red-800/60 rounded-md text-xs font-medium text-red-300 transition-colors"
            >
              🗑️ Limpar DB
            </button>
            <button
              onClick={fetchRepoContent}
              title="Sincronizar Repositório Git"
              className="flex items-center gap-1.5 px-3 py-1 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 rounded-md text-xs font-medium text-slate-300 transition-colors"
            >
              🔄 Git Sync
            </button>
            <button
              onClick={exportChatMarkdown}
              title="Exportar Log para MD"
              className="flex items-center gap-1.5 px-3 py-1 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 rounded-md text-xs font-medium text-slate-300 transition-colors"
            >
              📥 Exportar
            </button>
            {deferredInstallPrompt && (
              <button
                type="button"
                onClick={handleInstallApp}
                title="Instalar aplicativo no dispositivo (PWA)"
                className="flex items-center gap-1.5 px-3 py-1 bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-600/60 rounded-md text-xs font-bold text-emerald-200 transition-colors"
              >
                📲 Instalar App
              </button>
            )}
          </div>

          <a
            href="https://github.com/waltercassiano/central-de-agentes"
            target="_blank"
            rel="noopener noreferrer"
            title="Ver código e documentação no GitHub"
            className="hidden sm:flex items-center gap-1.5 px-2.5 xl:px-3 py-1 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 rounded-md text-xs font-medium text-slate-300 hover:text-white transition-colors"
          >
            <svg
              className="w-3.5 h-3.5 fill-current"
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
            <span className="hidden lg:inline">GitHub</span>
          </a>

          {!hasEncryptedVault() ? (
            <button
              onClick={() => setIsUnlockModalOpen(true)}
              title="Criar senha de acesso para proteger o aplicativo"
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1 bg-amber-950/60 hover:bg-amber-900/70 border border-amber-600/60 rounded-md text-xs font-bold text-amber-300 transition-colors"
            >
              <span>🔑</span>
              <span className="hidden sm:inline">Criar Senha</span>
            </button>
          ) : isVaultLocked ? (
            <button
              onClick={() => setIsUnlockModalOpen(true)}
              title="Fazer login para liberar suas chaves salvas"
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1 bg-amber-950/60 hover:bg-amber-900/70 border border-amber-600/60 rounded-md text-xs font-bold text-amber-300 transition-colors"
            >
              <span>🔑</span>
              <span className="hidden sm:inline">Entrar</span>
            </button>
          ) : (
            <>
              {isLegacyWeakPassword && (
                <button
                  onClick={() => {
                    setTempConfig(config);
                    setOpenConfigInPasswordChange(true);
                    setIsConfigOpen(true);
                  }}
                  title="Sua senha mestra atual é fraca/legada. Clique para atualizar para uma senha forte."
                  className="hidden xl:flex items-center gap-1 px-2.5 py-1 bg-amber-950/70 hover:bg-amber-900/80 border border-amber-500/60 rounded-md text-xs font-bold text-amber-200 transition-colors"
                >
                  ⚠️ Atualizar Senha
                </button>
              )}
              <button
                onClick={handleLockVault}
                title="Sair, limpar chaves da memória e voltar à tela de login"
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1 bg-slate-800/80 hover:bg-red-950/70 border border-slate-700/60 hover:border-red-700/60 rounded-md text-xs font-semibold text-slate-300 hover:text-red-200 transition-colors"
              >
                <span>🚪</span>
                <span className="hidden sm:inline">Sair</span>
              </button>
            </>
          )}

          <AppearancePopover
            appearance={appearance}
            onChange={handleUpdateAppearance}
            onReset={handleResetAppearance}
          />

          <button
            onClick={() => {
              setTempConfig(config);
              setOpenConfigInPasswordChange(false);
              setIsConfigOpen(true);
            }}
            title="Configurações da Central"
            className="px-2 sm:px-3 py-1 bg-purple-600 hover:bg-purple-500 rounded-md text-xs font-bold text-white shadow-lg shadow-purple-600/20 transition-all flex items-center gap-1"
          >
            <span>⚙️</span>
            <span className="hidden sm:inline">Configs</span>
          </button>

          <div ref={headerMenuRef} className="relative xl:hidden">
            <button
              type="button"
              aria-expanded={isHeaderMenuOpen}
              aria-haspopup="menu"
              title="Mais ações"
              onClick={() => setIsHeaderMenuOpen((v) => !v)}
              className={`px-2 py-1 rounded-md border text-xs font-bold transition-colors ${
                isHeaderMenuOpen
                  ? 'bg-slate-700 border-purple-500 text-slate-100'
                  : 'bg-slate-800/80 hover:bg-slate-700/80 border-slate-700/60 text-slate-300'
              }`}
            >
              ⋯
            </button>
            {isHeaderMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 z-50 w-52 bg-surface-panel border border-slate-700 rounded-xl p-1.5 shadow-2xl flex flex-col gap-1 text-xs"
              >
                <a
                  href="https://github.com/waltercassiano/central-de-agentes"
                  target="_blank"
                  rel="noopener noreferrer"
                  role="menuitem"
                  onClick={() => setIsHeaderMenuOpen(false)}
                  className="sm:hidden w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-elevated text-slate-200 font-medium"
                >
                  🔗 GitHub
                </a>
                {deferredInstallPrompt && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsHeaderMenuOpen(false);
                      handleInstallApp();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-200 font-semibold"
                  >
                    📲 Instalar App
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsHeaderMenuOpen(false);
                    fetchRepoContent();
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-elevated text-slate-200 font-medium"
                >
                  🔄 Git Sync
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsHeaderMenuOpen(false);
                    exportChatMarkdown();
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-elevated text-slate-200 font-medium"
                >
                  📥 Exportar Log (MD)
                </button>
                {!isVaultLocked && hasEncryptedVault() && isLegacyWeakPassword && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsHeaderMenuOpen(false);
                      setTempConfig(config);
                      setOpenConfigInPasswordChange(true);
                      setIsConfigOpen(true);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-amber-950/50 hover:bg-amber-900/60 text-amber-200 font-semibold"
                  >
                    ⚠️ Atualizar Senha
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsHeaderMenuOpen(false);
                    clearSessionHistory();
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-red-950/60 text-red-300 font-medium"
                >
                  🗑️ Limpar DB
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 2. ÁREA PRINCIPAL */}
      {activeAdminTab === 'kanban' ? (
        <KanbanBoardView
          tasks={tasks}
          agents={agents}
          adminName={config.adminName}
          assetsByTaskId={assetsByTaskId}
          isProcessingQueue={isProcessingQueue}
          autoProcessQueue={autoProcessQueue}
          isExecutionBusy={
            activeTaskCount >= getMaxTaskConcurrency() ||
            Boolean(speakingAgent) ||
            isAutoLooping ||
            isProcessingQueue ||
            (loading && activeTaskCount === 0)
          }
          qaAgentName={qaAgentName}
          notificationsEnabled={notificationsEnabled}
          notificationPermission={notificationPermission}
          onToggleQueue={toggleQueueProcessing}
          onToggleAutoQueue={handleToggleAutoQueue}
          onChangeQaAgent={handleChangeQaAgent}
          onToggleNotifications={handleToggleNotifications}
          onOpenCreateTask={handleOpenCreateTask}
          onMoveTask={moveTaskToStatus}
          onReassignTask={handleReassignTask}
          onEditTask={setEditingTask}
          onRemoveTask={removeTask}
          onRunTask={handleRunSingleTask}
          onRunQa={runQaForTask}
          onApproveQa={handleApproveQa}
          onRejectQa={handleRejectQa}
          onOpenChat={() => setActiveAdminTab('chat')}
          onImportTasks={importTasksToDB}
          onClearCompleted={clearCompletedTasks}
          onDownloadAsset={downloadAsset}
          onOpenRoutine={(routineId) => {
            setSelectedRoutineId(routineId);
            setActiveAdminTab('routines');
          }}
        />
      ) : activeAdminTab === 'routines' ? (
        <RoutinesView
          routines={routines}
          tasks={tasks}
          assetsByTaskId={assetsByTaskId}
          selectedRoutineId={selectedRoutineId}
          onSelectRoutine={setSelectedRoutineId}
          onOpenCreateRoutine={() => setEditingRoutine({})}
          onEditRoutine={(r) => setEditingRoutine(r)}
          onToggleRoutine={handleToggleRoutine}
          onDeleteRoutine={handleDeleteRoutine}
          onRunRoutineNow={(r) => triggerRoutineExecution(r, { manual: true })}
          onConsolidateRoutine={handleConsolidateRoutine}
          onOpenTask={(t) => setEditingTask(t)}
          onOpenKanban={() => setActiveAdminTab('kanban')}
        />
      ) : (
        <div className="relative flex-1 flex overflow-hidden min-h-0">
          {isDrawerMode && (showLeftPanel || showRightPanel) && (
            <div
              onClick={() => {
                setShowLeftPanel(false);
                setShowRightPanel(false);
              }}
              aria-hidden="true"
              className="fixed inset-0 z-30 bg-surface-overlay backdrop-blur-[1px] lg:hidden"
            />
          )}

          {/* PAINEL ESQUERDO: SKILLS E FERRAMENTAS MCP */}
          {showLeftPanel && (
            <aside className="fixed inset-y-0 left-0 z-40 w-[min(20rem,88vw)] bg-surface-panel shadow-2xl lg:static lg:z-auto lg:w-60 xl:w-64 lg:bg-surface-panel/80 lg:shadow-none border-r border-slate-800/80 p-3 flex flex-col gap-3 shrink-0 overflow-y-auto custom-scrollbar">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800 lg:hidden">
                <span className="text-xs font-bold text-slate-200">⚡ Skills &amp; MCP</span>
                <button
                  type="button"
                  onClick={() => setShowLeftPanel(false)}
                  aria-label="Fechar painel de Skills e MCP"
                  className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-white text-xs"
                >
                  ✕
                </button>
              </div>
          <div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-800/80 mb-2">
              <span className="text-xs font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1">
                ⚡ SKILLS (GITHUB)
              </span>
              <button
                onClick={fetchRepoContent}
                className="text-[0.6875rem] bg-slate-800/80 hover:bg-slate-700/80 px-2 py-0.5 rounded text-slate-300 border border-slate-700/50"
              >
                🔄
              </button>
            </div>

            <div
              className={`mb-2 px-2 py-1 rounded border text-[0.6875rem] font-mono truncate ${
                STATUS_BADGE_STYLES[githubStatus.state] || STATUS_BADGE_STYLES.idle
              }`}
              title={githubStatus.label}
            >
              {githubStatus.label}
            </div>

            <div className="space-y-1.5">
              {skills.length === 0 ? (
                <p className="text-xs text-slate-500 italic p-1">Nenhuma skill encontrada.</p>
              ) : (
                skills.map((s) => (
                  <div
                    key={s.name}
                    onClick={() => addSkillToAgent(s.name)}
                    className="px-3 py-2 bg-surface-elevated border border-slate-800/80 hover:border-purple-500/50 rounded-lg text-xs cursor-pointer group transition-all"
                  >
                    <span className="font-medium text-slate-300 group-hover:text-purple-300">
                      {s.name}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800">
            <div className="flex justify-between items-center pb-2 border-b border-slate-800/80 mb-2">
              <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1">
                🛠️ MCP TOOLS
              </span>
              <button
                onClick={fetchMcpToolsDirectly}
                className="text-[0.6875rem] bg-slate-800/80 hover:bg-slate-700/80 px-2 py-0.5 rounded text-slate-300 border border-slate-700/50"
              >
                🔄
              </button>
            </div>

            <div
              className={`mb-2 px-2 py-1 rounded border text-[0.6875rem] font-mono truncate ${
                STATUS_BADGE_STYLES[mcpStatus.state] || STATUS_BADGE_STYLES.idle
              }`}
              title={mcpStatus.label}
            >
              {mcpStatus.label}
            </div>

            <div className="space-y-1.5">
              {mcpTools.length === 0 ? (
                <p className="text-xs text-slate-500 italic p-1">Nenhum servidor MCP SSE conectado.</p>
              ) : (
                mcpTools.map((t) => {
                  const isAssigned = selectedAgent?.activeTools?.includes(t.name);
                  return (
                    <div
                      key={t.name}
                      onClick={() => toggleToolInAgent(t.name)}
                      className={`px-3 py-2 border rounded-lg text-xs cursor-pointer group transition-all ${
                        isAssigned
                          ? 'bg-cyan-950/40 border-cyan-500 text-cyan-200'
                          : 'bg-surface-elevated border-slate-800/80 hover:border-cyan-500/50 text-slate-300'
                      }`}
                    >
                      <div className="font-medium flex justify-between items-center">
                        <span>{t.name}</span>
                        {isAssigned && (
                          <span className="text-[0.625rem] bg-cyan-500/20 px-1 rounded">Ativo</span>
                        )}
                      </div>
                      <p className="text-[0.6875rem] text-slate-500 truncate mt-0.5">{t.description}</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>
          )}

        {/* PAINEL CENTRAL: CANAL DE CHAT */}
        <main className="flex-1 flex flex-col bg-surface-sunken min-w-0 lg:border-r border-slate-800/80">
          <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 border-b border-slate-800/80 bg-surface-panel/50 flex flex-col md:flex-row md:items-center md:justify-between gap-1.5 sm:gap-2">
            <div className="flex items-center justify-between gap-2 md:contents">
              <div className="flex items-center gap-1.5 min-w-0 md:order-1">
                <button
                  onClick={toggleLeftPanel}
                  title={showLeftPanel ? 'Ocultar Skills & MCP' : 'Mostrar Skills & MCP'}
                  className="px-2 py-1 md:py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-[0.725rem] border border-slate-700/60 flex items-center gap-1 whitespace-nowrap"
                >
                  <span>◧</span>
                  <span className="lg:hidden">Skills</span>
                </button>
                <span className="hidden md:inline text-emerald-400 font-mono text-xs font-bold whitespace-nowrap">
                  # canal-dos-agentes
                </span>
                <span className="hidden xl:inline text-[0.725rem] text-slate-500">
                  (window: {config.slidingWindowSize || 10} | timeout: {config.userTimeoutSeconds || 30}s)
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 md:order-3">
                <button
                  type="button"
                  onClick={() => setShowMobileChatControls((v) => !v)}
                  aria-expanded={showMobileChatControls}
                  title="Opções de Stream, Áudio, Turnos e Debate"
                  className={`md:hidden px-2 py-1 rounded text-[0.725rem] border font-medium flex items-center gap-1 whitespace-nowrap transition-colors ${
                    showMobileChatControls || config.streamMode || config.enableAudio
                      ? 'bg-purple-950/60 border-purple-600/60 text-purple-200'
                      : 'bg-slate-800/80 border-slate-700/60 text-slate-300'
                  }`}
                >
                  <span>🎛️ Opções</span>
                  {(config.streamMode || config.enableAudio) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  )}
                </button>
                <button
                  onClick={handleSingleStep}
                  disabled={loading || Boolean(speakingAgent) || isAutoLooping}
                  className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap"
                >
                  ▶ Passo
                </button>
                <button
                  onClick={toggleRightPanel}
                  title={showRightPanel ? 'Ocultar Agente Selecionado' : 'Mostrar Agente Selecionado'}
                  className="px-2 py-1 md:py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-[0.725rem] border border-slate-700/60 flex items-center gap-1 whitespace-nowrap"
                >
                  <span className="lg:hidden">Agente</span>
                  <span>◨</span>
                </button>
              </div>
            </div>

            <div
              className={`${
                showMobileChatControls ? 'flex' : 'hidden'
              } md:flex items-center gap-1.5 sm:gap-2 flex-wrap pt-1.5 md:pt-0 border-t md:border-t-0 border-slate-800/60 md:order-2 md:flex-1`}
            >
              <button
                onClick={() => updateQuickConfig({ streamMode: !config.streamMode })}
                title="Alternar Modo Streaming"
                className={`text-[0.6875rem] px-2 py-0.5 rounded border font-medium transition-all whitespace-nowrap ${
                  config.streamMode
                    ? 'bg-purple-950/60 text-purple-300 border-purple-700/70'
                    : 'bg-slate-900/80 text-slate-500 border-slate-800 hover:text-slate-300'
                }`}
              >
                ⚡ Stream {config.streamMode ? 'On' : 'Off'}
              </button>
              <button
                onClick={() => updateQuickConfig({ enableAudio: !config.enableAudio })}
                title="Alternar Síntese de Voz (TTS)"
                className={`text-[0.6875rem] px-2 py-0.5 rounded border font-medium transition-all whitespace-nowrap ${
                  config.enableAudio
                    ? 'bg-blue-950/60 text-blue-300 border-blue-700/70'
                    : 'bg-slate-900/80 text-slate-500 border-slate-800 hover:text-slate-300'
                }`}
              >
                🔊 Áudio {config.enableAudio ? 'On' : 'Off'}
              </button>
              <label className="flex items-center gap-1 text-[0.6875rem] text-slate-400 bg-slate-900/80 border border-slate-800 px-2 py-0.5 rounded whitespace-nowrap">
                <span>Turnos:</span>
                <select
                  value={config.maxDebateTurns || 3}
                  onChange={(e) =>
                    updateQuickConfig({ maxDebateTurns: parseInt(e.target.value, 10) || 3 })
                  }
                  className="bg-transparent text-purple-300 font-bold focus:outline-none cursor-pointer"
                >
                  {[3, 4, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={n} className="bg-surface-panel">
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button
                onClick={() => {
                  if (userInput.trim()) setDebateTopic(userInput.trim());
                  setIsDebateSetupOpen(true);
                }}
                disabled={isAutoLooping}
                title="Escolher participantes, tema e turnos do debate"
                className="text-[0.6875rem] px-2 py-0.5 rounded border font-medium transition-all disabled:opacity-50 bg-purple-950/50 text-purple-300 border-purple-700/60 hover:bg-purple-900/50 whitespace-nowrap"
              >
                💬 Debate ({debateParticipants.length || agents.length})
              </button>
            </div>

            {(debateStage > 0 || prefetchingAgent) && (
              <div className="flex items-center gap-1.5 flex-wrap md:order-4">
                {debateStage > 0 && (
                  <span className="text-[0.6875rem] bg-purple-900/50 text-purple-200 border border-purple-600 px-2 py-0.5 rounded animate-pulse whitespace-nowrap">
                    💬 Debate {debateStage}/{config.maxDebateTurns || 3}
                  </span>
                )}
                {prefetchingAgent && (
                  <span className="text-[0.6875rem] bg-cyan-950/60 text-cyan-300 border border-cyan-700/60 px-2 py-0.5 rounded animate-pulse whitespace-nowrap">
                    ⚡ Preparando @{prefetchingAgent}...
                  </span>
                )}
              </div>
            )}
          </div>

          {/* BARRA COMPACTA DE STATUS DOS AGENTES */}
          {agents.length > 0 && (
            <div className="px-2.5 sm:px-3 py-1.5 border-b border-slate-800/60 bg-surface-canvas flex items-center gap-1.5 overflow-x-auto no-scrollbar md:custom-scrollbar shrink-0">
              <span className="text-[0.6875rem] text-slate-500 font-mono mr-1 shrink-0">Mesa:</span>
              {agents.map((a) => {
                const clean = a.name.replace('.md', '');
                const cleanLower = clean.toLowerCase();
                const isAgentSpeaking = speakingAgent?.toLowerCase() === cleanLower;
                const isAgentThinking = activeAgentName?.toLowerCase() === cleanLower;
                const isAgentPrefetch = prefetchingAgent?.toLowerCase() === cleanLower;
                const reaction = reactions[cleanLower];
                const isSelected = selectedAgent?.name === a.name;

                return (
                  <button
                    key={a.name}
                    onClick={() => setSelectedAgent(a)}
                    className={`px-2.5 py-0.5 rounded-full text-[0.725rem] font-mono border flex items-center gap-1.5 shrink-0 transition-all ${
                      isAgentSpeaking
                        ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200 shadow-sm shadow-emerald-500/20'
                        : isAgentThinking
                        ? 'bg-purple-950/70 border-purple-400 text-purple-200 animate-pulse'
                        : isAgentPrefetch
                        ? 'bg-cyan-950/60 border-cyan-500/70 text-cyan-200'
                        : isSelected
                        ? 'bg-slate-800 border-purple-500/70 text-slate-100'
                        : 'bg-surface-elevated border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>
                      {isAgentSpeaking ? '🎙️' : isAgentThinking ? '⏳' : isAgentPrefetch ? '⚡' : '●'}
                    </span>
                    <span>@{clean}</span>
                    {reaction?.active && <span>{reaction.emoji || '💬'}</span>}
                  </button>
                );
              })}
            </div>
          )}

          <div ref={chatContainerRef} className="flex-1 p-4 overflow-y-auto space-y-3 custom-scrollbar">
            {chatHistory.length === 0 && !streamingMessage ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
                <div className="w-10 h-10 rounded-full bg-slate-900/80 flex items-center justify-center mb-2 text-lg border border-slate-800">
                  💬
                </div>
                <p className="text-xs font-semibold">Canal de agentes ativo.</p>
                <p className="text-[0.725rem] mt-0.5">
                  Digite uma mensagem com @agente, use ⚡ Debate Aberto ou 💬 Configurar Debate.
                </p>
              </div>
            ) : (
              chatHistory.map((msg, i) => (
                <div
                  key={msg.id || i}
                  className={`p-2.5 sm:p-3 rounded-xl border-l-4 transition-all min-w-0 ${
                    msg.role === 'user'
                      ? 'bg-surface-user-msg border-blue-500 ml-2 sm:ml-6'
                      : 'bg-surface-elevated/60 border-purple-500 mr-2 sm:mr-6'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1 gap-2">
                    <span className="text-xs font-bold text-purple-300 font-mono">
                      {msg.name || msg.role}
                    </span>
                    <div className="flex items-center gap-2">
                      {msg.role === 'assistant' &&
                        msg.name !== 'Sistema' &&
                        msg.name !== 'Sistema MCP' && (
                          <button
                            type="button"
                            onClick={() => handleTurnMessageIntoKanbanTask(msg)}
                            title="Transformar esta conclusão/resposta em um card no Kanban"
                            className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-amber-600/80 border border-slate-700/70 text-[0.625rem] text-slate-300 hover:text-white font-semibold transition-colors"
                          >
                            📋 Virar Card
                          </button>
                        )}
                      <span className="text-[0.6875rem] text-slate-500 font-mono">
                        {new Date(msg.timestamp || Date.now()).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                  <div
                    className="text-sm text-slate-200 markdown-content max-w-none leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: DOMPurify.sanitize(marked.parse(msg.content || '')),
                    }}
                  />
                </div>
              ))
            )}

            {streamingMessage && (
              <div className="p-2.5 sm:p-3 rounded-xl border-l-4 border-purple-400 bg-surface-elevated/80 mr-2 sm:mr-6 min-w-0">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold text-purple-300 font-mono flex items-center gap-1.5">
                    {streamingMessage.name}
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-ping" />
                  </span>
                  <span className="text-[0.6875rem] text-purple-400 font-mono">streaming...</span>
                </div>
                <div
                  className="text-sm text-slate-200 markdown-content max-w-none leading-relaxed"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(marked.parse(streamingMessage.content || '')),
                  }}
                />
              </div>
            )}

            {loading && activeAgentName && !streamingMessage && (
              <div className="p-2.5 sm:p-3 rounded-xl border-l-4 border-purple-500 bg-surface-elevated/80 mr-2 sm:mr-6 animate-pulse flex items-center gap-2 min-w-0">
                <div className="w-2 h-2 rounded-full bg-purple-400 animate-ping" />
                <span className="text-xs font-mono text-purple-300 font-semibold">
                  @{activeAgentName} está processando...
                </span>
                <div className="flex gap-1 ml-auto">
                  <span className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" />
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <VoiceRecorderHud
            mode={voiceMode}
            isListening={isListening}
            elapsedSeconds={voiceElapsedSeconds}
            draft={voiceDraft}
            isCancelZone={voiceCancelZone}
            feedback={voiceFeedback}
            onConfirm={finishVoiceSession}
            onCancel={cancelVoiceSession}
            onDismissFeedback={() => setVoiceFeedback(null)}
          />

          <div className="p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:p-3 bg-surface-panel border-t border-slate-800/80 flex flex-col md:flex-row md:items-end gap-2">
            <div className="w-full md:flex-1 relative bg-surface-elevated rounded-xl border border-slate-700/60 focus-within:border-purple-500 transition-all flex flex-col">
              <textarea
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Digite sua mensagem ou @agente..."
                rows={Math.min(Math.max(userInput.split('\n').length, 1), 5)}
                disabled={loading}
                className="w-full bg-transparent px-3 py-2 text-sm sm:text-xs text-slate-200 placeholder-slate-500 focus:outline-none resize-none leading-relaxed font-mono min-h-[40px] custom-scrollbar"
              />

              <div className="hidden sm:flex px-3 pb-1 justify-between items-center text-[0.6875rem] text-slate-500 select-none border-t border-slate-800/40 pt-1">
                <span className="flex items-center gap-1.5 font-mono">
                  <span className="text-purple-400 font-bold">Markdown:</span> **negrito**, `código`,
                  *itálico*, @agente
                </span>
                <span className="font-mono text-[0.625rem] text-slate-600">
                  Shift+Enter = Nova linha | Enter = Enviar
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end shrink-0">
              <VoiceMicButton
                mode={voiceMode}
                isListening={isListening}
                isCancelZone={voiceCancelZone}
                onPointerDown={handleMicPointerDown}
                onPointerMove={handleMicPointerMove}
                onPointerUp={handleMicPointerUp}
                onPointerCancel={handleMicPointerCancel}
                onKeyDown={handleMicKeyDown}
              />

              {(loading || Boolean(speakingAgent)) && !isAutoLooping ? (
                <button
                  onClick={stopAllExecutions}
                  className="flex-1 sm:flex-none bg-red-600 hover:bg-red-500 text-white font-semibold px-3 sm:px-4 py-2 rounded-xl text-xs transition-all shadow-lg shadow-red-900/20 flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[42px] whitespace-nowrap"
                >
                  <span>⏹️ Parar</span>
                </button>
              ) : (
                <button
                  onClick={handleSendMessage}
                  disabled={loading || Boolean(speakingAgent) || !userInput.trim()}
                  className="flex-1 sm:flex-none bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-semibold px-3 sm:px-4 py-2 rounded-xl text-xs transition-all shadow-lg shadow-blue-900/20 flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[42px] whitespace-nowrap"
                >
                  <span>Enviar</span>
                </button>
              )}

              {isAutoLooping ? (
                <button
                  onClick={stopAllExecutions}
                  className="flex-1 sm:flex-none bg-red-600 hover:bg-red-500 text-white font-semibold px-3 sm:px-4 py-2 rounded-xl text-xs transition-all shadow-lg shadow-red-900/20 flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[42px] whitespace-nowrap"
                >
                  <span>⏹️ Parar Debate</span>
                </button>
              ) : (
                <>
                  <button
                    onClick={() =>
                      handleStartDebate({
                        openProblemSolving: true,
                        topicText: userInput,
                      })
                    }
                    disabled={loading || Boolean(speakingAgent)}
                    title="Debate aberto entre todos os agentes no chat até chegar a uma decisão/conclusão"
                    className="flex-1 sm:flex-none bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-semibold px-2.5 sm:px-3 py-2 rounded-xl text-xs transition-all shadow-lg shadow-purple-900/20 flex items-center justify-center gap-1 whitespace-nowrap min-h-[38px] sm:min-h-[42px]"
                  >
                    <span className="sm:hidden">⚡ Debate</span>
                    <span className="hidden sm:inline">⚡ Debate Aberto</span>
                  </button>
                  <button
                    onClick={() => {
                      if (userInput.trim()) {
                        setDebateTopic(userInput.trim());
                      }
                      setIsDebateSetupOpen(true);
                    }}
                    disabled={loading || Boolean(speakingAgent)}
                    title="Selecionar participantes, tema e iniciar debate"
                    className="flex-1 sm:flex-none bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-semibold px-2.5 sm:px-3 py-2 rounded-xl text-xs transition-all shadow-lg shadow-cyan-900/20 flex items-center justify-center gap-1 whitespace-nowrap min-h-[38px] sm:min-h-[42px]"
                  >
                    <span className="sm:hidden">💬 Config.</span>
                    <span className="hidden sm:inline">💬 Configurar Debate</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </main>

        {/* PAINEL DIREITO EXTERNO: AGENTE SELECIONADO */}
        {showRightPanel && (
        <aside className="fixed inset-y-0 right-0 z-40 w-[min(22rem,90vw)] bg-surface-panel shadow-2xl lg:static lg:z-auto lg:w-72 xl:w-80 lg:bg-surface-panel/80 lg:shadow-none border-l border-slate-800/80 lg:border-l-0 p-3 flex flex-col gap-3 shrink-0 overflow-y-auto custom-scrollbar">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              🤖 AGENTE SELECIONADO
            </div>
            <button
              type="button"
              onClick={() => setShowRightPanel(false)}
              aria-label="Fechar painel do agente selecionado"
              className="lg:hidden px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-white text-xs"
            >
              ✕
            </button>
          </div>

          <div className="flex gap-1 flex-wrap">
            {agents.map((a) => (
              <button
                key={a.name}
                onClick={() => setSelectedAgent(a)}
                className={`px-2.5 py-1 text-xs rounded-lg border font-bold transition-all ${
                  selectedAgent?.name === a.name
                    ? 'bg-purple-600 border-purple-500 text-white shadow-lg shadow-purple-600/20'
                    : 'bg-surface-elevated border-slate-800/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                {a.name.replace('.md', '')}
              </button>
            ))}
          </div>

          {selectedAgent && (
            <div className="flex-1 flex flex-col gap-3">
              {config.enableAudio && (
                <div className="p-3 bg-surface-sunken rounded-xl border border-slate-800/80 space-y-2">
                  <div className="text-xs font-bold text-blue-400 flex items-center gap-1">
                    🔊 Configuração de Voz: @{selectedAgent.name.replace('.md', '')}
                  </div>

                  <div>
                    <label className="block text-[0.6875rem] text-slate-400 mb-1">Voz do Sistema:</label>
                    <select
                      value={selectedAgent.voiceURI || ''}
                      onChange={(e) => updateAgentAudioParam('voiceURI', e.target.value)}
                      className="w-full bg-surface-elevated border border-slate-800/80 p-1.5 rounded-lg text-[0.6875rem] text-blue-300 focus:outline-none"
                    >
                      <option value="">Padrão (Auto PT-BR)</option>
                      {availableVoices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between text-[0.6875rem] text-slate-400 mb-0.5">
                      <span>Tom (Pitch):</span>
                      <span>{selectedAgent.pitch || 1.0}</span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="1.5"
                      step="0.05"
                      value={selectedAgent.pitch || 1.0}
                      onChange={(e) => updateAgentAudioParam('pitch', e.target.value)}
                      className="w-full accent-blue-500 h-1 bg-slate-800 rounded"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[0.6875rem] text-slate-400 mb-0.5">
                      <span>Velocidade (Rate):</span>
                      <span>{selectedAgent.rate || 1.05}</span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="1.8"
                      step="0.05"
                      value={selectedAgent.rate || 1.05}
                      onChange={(e) => updateAgentAudioParam('rate', e.target.value)}
                      className="w-full accent-blue-500 h-1 bg-slate-800 rounded"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-800/70 space-y-1.5">
                    <label className="block text-[0.6875rem] text-slate-400">
                      Texto para testar a voz:
                    </label>
                    <textarea
                      rows={2}
                      value={voiceTestText}
                      onChange={(e) => handleVoiceTestTextChange(e.target.value)}
                      placeholder="Digite uma frase para testar a voz deste agente..."
                      className="w-full bg-surface-elevated border border-slate-800/80 p-1.5 rounded-lg text-[0.725rem] text-slate-200 placeholder-slate-600 resize-y focus:outline-none focus:border-blue-500 custom-scrollbar"
                    />
                    <button
                      type="button"
                      onClick={handleTestAgentVoice}
                      disabled={Boolean(speakingAgent) && !isTestingVoice}
                      className={`w-full py-1.5 rounded-lg text-[0.725rem] font-bold transition-colors border disabled:opacity-40 disabled:cursor-not-allowed ${
                        isTestingVoice
                          ? 'bg-red-900/70 hover:bg-red-800/80 text-red-100 border-red-600/60'
                          : 'bg-blue-600/85 hover:bg-blue-500 text-white border-blue-500/60'
                      }`}
                    >
                      {isTestingVoice ? '⏹ Parar Teste' : '▶ Play'}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <div className="text-xs font-bold text-slate-400 mb-1">Skills Vinculadas:</div>
                <div className="flex flex-wrap gap-1 p-2 bg-surface-sunken rounded-xl border border-slate-800/80 min-h-[38px]">
                  {selectedAgent.activeSkills.length === 0 ? (
                    <span className="text-[0.6875rem] text-slate-600 italic">Nenhuma skill vinculada.</span>
                  ) : (
                    selectedAgent.activeSkills.map((sk) => (
                      <span
                        key={sk}
                        onClick={() => removeSkillFromAgent(sk)}
                        className="bg-purple-900/40 hover:bg-red-900/60 text-purple-200 hover:text-red-200 px-2 py-0.5 rounded-md text-[0.6875rem] border border-purple-700/50 cursor-pointer flex items-center gap-1 transition-colors"
                      >
                        {sk} ✕
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-cyan-400 mb-1 font-mono">
                  Ferramentas MCP Nativas:
                </div>
                <div className="flex flex-wrap gap-1 p-2 bg-surface-sunken rounded-xl border border-slate-800/80 min-h-[38px]">
                  {!selectedAgent.activeTools || selectedAgent.activeTools.length === 0 ? (
                    <span className="text-[0.6875rem] text-slate-600 italic">
                      Nenhuma ferramenta MCP vinculada.
                    </span>
                  ) : (
                    selectedAgent.activeTools.map((tName) => (
                      <span
                        key={tName}
                        onClick={() => toggleToolInAgent(tName)}
                        className="bg-cyan-900/40 hover:bg-red-900/60 text-cyan-200 hover:text-red-200 px-2 py-0.5 rounded-md text-[0.6875rem] border border-cyan-700/50 cursor-pointer flex items-center gap-1 transition-colors"
                      >
                        🛠️ {tName} ✕
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="flex-1 flex flex-col min-h-[140px]">
                <div className="text-xs font-bold text-slate-400 mb-1">System Prompt Compilado:</div>
                <textarea
                  readOnly
                  value={compilePromptForAgent(selectedAgent)}
                  className="flex-1 w-full bg-surface-sunken border border-slate-800/80 p-2.5 rounded-xl text-[0.6875rem] text-emerald-400 font-mono resize-none focus:outline-none custom-scrollbar"
                />
              </div>
            </div>
          )}
        </aside>
        )}
      </div>
      )}

      <TaskEditModal
        editingTask={editingTask}
        setEditingTask={setEditingTask}
        allTasks={tasks}
        onSelectTask={setEditingTask}
        agents={agents}
        adminName={config.adminName}
        assets={editingTask ? assetsByTaskId[editingTask.id] || [] : []}
        onSave={handleSaveTaskEdit}
        onRunTask={handleRunSingleTask}
        onUploadAsset={handleUploadAsset}
        onDeleteAsset={handleDeleteAsset}
        onSaveResultAsAsset={handleSaveResultAsAsset}
        onRunQa={runQaForTask}
        onApproveQa={handleApproveQa}
        onRejectQa={handleRejectQa}
        onAddComment={handleAddAdminComment}
        isExecutionBusy={
          activeTaskCount >= getMaxTaskConcurrency() ||
          Boolean(speakingAgent) ||
          isAutoLooping ||
          isProcessingQueue ||
          (loading && activeTaskCount === 0)
        }
        onClose={() => setEditingTask(null)}
      />

      <DebateSetupModal
        isOpen={isDebateSetupOpen}
        agents={agents}
        selectedAgentNames={debateParticipants}
        topic={debateTopic}
        maxTurns={config.maxDebateTurns || 3}
        onToggleParticipant={handleToggleDebateParticipant}
        onSelectAllParticipants={handleSelectAllDebateParticipants}
        onChangeTopic={setDebateTopic}
        onChangeMaxTurns={(val) => updateQuickConfig({ maxDebateTurns: val })}
        onConfirmStart={() => {
          setIsDebateSetupOpen(false);
          handleStartDebate({
            participantNames: debateParticipants,
            topicText: debateTopic,
            maxTurns: config.maxDebateTurns || 3,
          });
        }}
        onClose={() => setIsDebateSetupOpen(false)}
      />

      {toastNotifications.length > 0 && (
        <div className="fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-4 sm:right-4 z-50 flex flex-col gap-2 sm:max-w-xs pointer-events-none">
          {toastNotifications.map((toast) => (
            <div
              key={toast.id}
              onClick={() => {
                setActiveAdminTab('kanban');
                const found = tasksRef.current.find((t) => t.id === toast.taskId);
                if (found) setEditingTask(found);
                setToastNotifications((prev) => prev.filter((item) => item.id !== toast.id));
              }}
              className="pointer-events-auto cursor-pointer bg-surface-elevated/95 border border-cyan-600/60 rounded-xl p-3 shadow-2xl text-xs hover:border-amber-400 transition-all"
            >
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="font-bold text-cyan-300">{toast.title}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setToastNotifications((prev) => prev.filter((item) => item.id !== toast.id));
                  }}
                  className="text-slate-500 hover:text-slate-300 text-[0.6875rem]"
                >
                  ✕
                </button>
              </div>
              <p className="text-[0.725rem] text-slate-300 leading-snug">{toast.body}</p>
            </div>
          ))}
        </div>
      )}

      <RoutineFormModal
        isOpen={Boolean(editingRoutine)}
        editingRoutine={editingRoutine}
        agents={agents}
        onSave={handleSaveRoutine}
        onClose={() => setEditingRoutine(null)}
      />

      <ConfigModal
        isOpen={isConfigOpen}
        tempConfig={tempConfig}
        setTempConfig={setTempConfig}
        appearance={appearance}
        onAppearanceChange={handleUpdateAppearance}
        onResetAppearance={handleResetAppearance}
        isVaultLocked={isVaultLocked}
        hasVault={hasEncryptedVault()}
        isLegacyWeakPassword={isLegacyWeakPassword}
        initialChangePassword={openConfigInPasswordChange}
        onOpenUnlockModal={() => {
          setIsConfigOpen(false);
          setOpenConfigInPasswordChange(false);
          setIsUnlockModalOpen(true);
        }}
        onLockVault={handleLockVault}
        onSave={handleSaveConfig}
        onClose={() => {
          setOpenConfigInPasswordChange(false);
          setIsConfigOpen(false);
        }}
      />

      <VaultUnlockModal
        isOpen={isUnlockModalOpen}
        mode={isFirstAccess && !hasEncryptedVault() ? 'setup' : 'login'}
        adminName={config.adminName}
        appearance={appearance}
        onAppearanceChange={handleUpdateAppearance}
        onResetAppearance={handleResetAppearance}
        onUnlock={handleUnlockVault}
        onSetupVault={handleSetupVault}
        onContinueWithoutSecrets={() => setIsUnlockModalOpen(false)}
        onResetVault={handleResetVault}
      />
    </div>
  );
}
