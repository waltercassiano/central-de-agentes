/**
 * Fetches agents/*.md and skills/*.md from a public or private GitHub repository
 * and hydrates persisted per-agent skills, MCP tools, and voice settings from localStorage.
 */
export async function fetchGithubAgentsAndSkills({ ghToken, ghRepo }) {
  if (!ghRepo || !ghRepo.trim()) {
    return { configured: false, agents: [], skills: [] };
  }

  const cleanRepo = ghRepo.trim().replace(/^\/+|\/+$/g, '');
  const cleanToken = (ghToken || '').trim();

  const headers = {
    Accept: 'application/vnd.github.v3+json',
  };
  const rawHeaders = {
    Accept: 'application/vnd.github.v3.raw',
  };

  if (cleanToken) {
    headers.Authorization = `Bearer ${cleanToken}`;
    rawHeaders.Authorization = `Bearer ${cleanToken}`;
  }

  let treeRes = await fetch(
    `https://api.github.com/repos/${cleanRepo}/git/trees/main?recursive=1`,
    { headers }
  );

  if (!treeRes.ok) {
    treeRes = await fetch(
      `https://api.github.com/repos/${cleanRepo}/git/trees/master?recursive=1`,
      { headers }
    );
    if (!treeRes.ok) {
      throw new Error(
        `Falha ao acessar GitHub (${treeRes.status} ${treeRes.statusText || ''}).`.trim()
      );
    }
  }

  const treeData = await treeRes.json();
  const tree = treeData.tree || [];

  const agentFiles = tree.filter(
    (item) =>
      item.type === 'blob' &&
      item.path.toLowerCase().startsWith('agents/') &&
      item.path.endsWith('.md')
  );

  const skillFiles = tree.filter(
    (item) =>
      item.type === 'blob' &&
      item.path.toLowerCase().startsWith('skills/') &&
      item.path.endsWith('.md')
  );

  const savedSkillsMap = JSON.parse(localStorage.getItem('cfg_agent_skills') || '{}');
  const savedToolsMap = JSON.parse(localStorage.getItem('cfg_agent_mcp_tools') || '{}');
  const savedAudioParams = JSON.parse(localStorage.getItem('cfg_agents_audio') || '{}');

  const agents = await Promise.all(
    agentFiles.map(async (file) => {
      const rawRes = await fetch(file.url, { headers: rawHeaders });
      if (!rawRes.ok) {
        throw new Error(`Erro ao baixar agente ${file.path} (${rawRes.status}).`);
      }
      const text = await rawRes.text();
      const pathParts = file.path.split('/');
      const displayName = pathParts.length > 2 ? pathParts[1] : file.path.replace(/agents\//i, '');
      const cleanName = displayName.replace('.md', '');

      const savedSkills = savedSkillsMap[cleanName] || [];
      const savedTools = savedToolsMap[cleanName] || [];
      const savedAudio = savedAudioParams[cleanName] || {};

      return {
        name: displayName,
        path: file.path,
        raw: text,
        activeSkills: savedSkills,
        activeTools: savedTools,
        pitch: savedAudio.pitch !== undefined ? savedAudio.pitch : 1.0,
        rate: savedAudio.rate !== undefined ? savedAudio.rate : 1.05,
        voiceURI: savedAudio.voiceURI || '',
      };
    })
  );

  const skills = await Promise.all(
    skillFiles.map(async (file) => {
      const rawRes = await fetch(file.url, { headers: rawHeaders });
      if (!rawRes.ok) {
        throw new Error(`Erro ao baixar skill ${file.path} (${rawRes.status}).`);
      }
      const text = await rawRes.text();
      const pathParts = file.path.split('/');
      const displayName = pathParts.length > 2 ? pathParts[1] : file.path.replace(/skills\//i, '');

      return { name: displayName, text };
    })
  );

  return { configured: true, agents, skills };
}
