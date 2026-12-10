export const MIN_PASSPHRASE_LENGTH = 12;
export const RECOMMENDED_PASSPHRASE_LENGTH = 16;
export const MAX_PASSPHRASE_LENGTH = 256;
export const MIN_UNIQUE_CHARS = 4;

// Curated client-side list of common/compromised passphrases (never sent over the network)
const COMMON_PASSPHRASES = new Set([
  '123456789012',
  '1234567890123',
  '12345678901234',
  '123456789012345',
  '1234567890123456',
  '012345678901',
  '987654321098',
  '000000000000',
  '111111111111',
  'qwertyuiopas',
  'qwertyuiopasdf',
  'qwerty123456',
  'asdfghjklzxc',
  'zxcvbnmasdfg',
  '1q2w3e4r5t6y',
  '1qaz2wsx3edc',
  'password1234',
  'password12345',
  'password123456',
  'passw0rd1234',
  'p@ssword1234',
  'admin1234567',
  'administrator',
  'iloveyou1234',
  'letmein12345',
  'welcome12345',
  'monkey123456',
  'dragon123456',
  'master123456',
  'sunshine1234',
  'princess1234',
  'football1234',
  'baseball1234',
  'superman1234',
  'trustno11234',
  'correcthorsebatterystaple',
  'tr0ub4dor&3',
  'senhasegura12',
  'senhasegura123',
  'minhasenha12',
  'minhasenha123',
  'senhamestra12',
  'senhamestra123',
  'senhaforte12',
  'senhaforte123',
  'senhapadrao12',
  'mudarsenha12',
  'mudarsenha123',
  'trocar123456',
  'acessolocal12',
  'centralagentes',
  'centraldeagentes',
  'centraldemonitoramento',
  'brasil123456',
  'teste1234567',
  'abcdefghijkl',
  'abcdefghijklmnop',
]);

const PASSPHRASE_WORDS = [
  'abacate', 'abelha', 'abismo', 'abrigo', 'acacia', 'acero', 'acorde', 'adaga',
  'afeto', 'agora', 'agulha', 'alazao', 'alcateia', 'alecrim', 'alento', 'alface',
  'algema', 'alianza', 'alivio', 'almoco', 'alpinista', 'altar', 'altitude', 'alvorada',
  'amarelo', 'ameixa', 'amendoa', 'amizade', 'amparo', 'ampola', 'ancora', 'andorinha',
  'anfiteatro', 'angulo', 'animal', 'aniversario', 'anjo', 'antena', 'anzol', 'apelo',
  'apito', 'aplauso', 'aposta', 'aquario', 'aquela', 'arado', 'arame', 'arara',
  'arbusto', 'arco', 'ardor', 'areia', 'arena', 'aresta', 'argila', 'arma',
  'armario', 'aroma', 'arpao', 'arquivo', 'arranjo', 'arroz', 'arte', 'artigo',
  'arvore', 'asfalto', 'aspiral', 'assento', 'astro', 'atadura', 'atalho', 'atento',
  'atlas', 'atleta', 'atmosfera', 'atomo', 'atraso', 'atriz', 'audio', 'augusto',
  'aurora', 'ausente', 'autora', 'avanco', 'aveia', 'avela', 'avenida', 'avesso',
  'aviador', 'aviao', 'aviso', 'azaleia', 'azeite', 'azeitona', 'azimute', 'azul',
  'bacana', 'bacia', 'bagagem', 'baia', 'bailado', 'bairro', 'baixo', 'balada',
  'balanca', 'balao', 'balcao', 'balde', 'baleia', 'baliza', 'balsa', 'bambu',
  'banana', 'banco', 'banda', 'bandeira', 'banho', 'banjo', 'banquete', 'baralho',
  'barata', 'barba', 'barco', 'bardo', 'barra', 'barraca', 'barreira', 'barril',
  'basalto', 'base', 'batalha', 'batata', 'bateria', 'batida', 'batom', 'baunilha',
  'bazar', 'bebida', 'beijo', 'beira', 'beleza', 'beliche', 'bengala', 'berco',
  'berinjela', 'bermuda', 'besouro', 'beterraba', 'bexiga', 'bicho', 'bicicleta', 'bife',
  'bigode', 'bigorna', 'bilhete', 'binomio', 'bioma', 'biombo', 'biscoito', 'bispo',
  'bisturi', 'bloco', 'blusa', 'boato', 'bobina', 'boca', 'bode', 'boia',
  'boina', 'bola', 'bolacha', 'boleto', 'bolha', 'bolo', 'bolsa', 'bolso',
  'bomba', 'bombeiro', 'bonde', 'boneca', 'bonito', 'bonus', 'borda', 'bordado',
  'bosque', 'bota', 'botao', 'boteco', 'botina', 'boto', 'boxe', 'braco',
  'brasa', 'bravo', 'brecha', 'brejo', 'breve', 'briga', 'brilho', 'brinde',
  'brinquedo', 'brisa', 'broca', 'broche', 'bronca', 'bronze', 'broto', 'bruxa',
  'bucha', 'bufalo', 'bule', 'buraco', 'burro', 'busca', 'bussola', 'busto',
  'cabana', 'cabeca', 'cabelo', 'cabide', 'cabine', 'cabo', 'cabra', 'cacau',
  'cacho', 'cacique', 'cadeado', 'cadeira', 'caderno', 'cafeeiro', 'cafune', 'caixa',
  'caixote', 'cajado', 'caju', 'calado', 'calca', 'calcada', 'calda', 'caldeira',
  'caldo', 'calice', 'calma', 'calor', 'calota', 'cama', 'camada', 'camara',
  'camelo', 'camera', 'caminho', 'camisa', 'camomila', 'campina', 'campo', 'camurca',
  'canal', 'canario', 'canastra', 'cancao', 'candeeiro', 'caneca', 'canela', 'caneta',
  'canguru', 'canhao', 'canivete', 'canoa', 'cansa', 'cantiga', 'cantina', 'canto',
  'canudo', 'capa', 'capacete', 'capela', 'capim', 'capital', 'capitao', 'capote',
  'capricho', 'capsula', 'captura', 'caracol', 'caramelo', 'caravana', 'carvao', 'carimbo',
  'carinho', 'carneiro', 'carona', 'carpa', 'carpinteiro', 'carreira', 'carreta', 'carro',
  'carta', 'cartaz', 'carteira', 'cartola', 'carvalho', 'casa', 'casaco', 'casca',
  'cascata', 'casco', 'casebre', 'caspa', 'castelo', 'castor', 'casulo', 'catador',
  'catavento', 'catedral', 'cativo', 'cauda', 'caule', 'causa', 'cautela', 'cavalo',
  'caverna', 'caviar', 'cebola', 'cedro', 'cegonha', 'celeiro', 'celula', 'cimento',
  'cenario', 'cenoura', 'centavo', 'centeio', 'centro', 'cera', 'cerca', 'cereal',
  'cereja', 'cerne', 'certeza', 'cervo', 'cesta', 'cesto', 'cetim', 'cetro',
  'cevada', 'chacara', 'chale', 'chama', 'chamado', 'chamine', 'chance', 'chao',
  'chapa', 'chapeu', 'charada', 'charme', 'chave', 'chefe', 'chegada', 'cheiro',
  'cheque', 'chicote', 'chifre', 'chinelo', 'chispa', 'chita', 'chocalho', 'choque',
  'choro', 'choupana', 'chuchu', 'chuva', 'chuveiro', 'cicatriz', 'ciclo', 'cidadao',
  'cidade', 'cidra', 'cifra', 'cigano', 'cigarra', 'cilada', 'cilindro', 'cima',
  'cimo', 'cinco', 'cinema', 'cinza', 'cio', 'cipo', 'circo', 'circulo',
  'ciranda', 'cisne', 'cisterna', 'citacao', 'ciume', 'clara', 'clareza', 'clarim',
  'classe', 'clava', 'clave', 'clima', 'clique', 'clube', 'coala', 'cobertor',
  'cobra', 'cobre', 'cocada', 'coceira', 'coelho', 'cofre', 'cogumelo', 'coice',
  'coisa', 'colar', 'colcha', 'colchao', 'colega', 'coleira', 'colher', 'colina',
  'colmeia', 'colono', 'coluna', 'comadre', 'comando', 'combate', 'cometa', 'comida',
  'comitiva', 'compadre', 'compasso', 'compra', 'comum', 'concha', 'condado', 'conde',
  'cone', 'confeito', 'confianca', 'conforto', 'congo', 'conjunto', 'conquista', 'conselho',
  'conta', 'contato', 'conto', 'contorno', 'contrato', 'convite', 'copa', 'copo',
  'coqueiro', 'coracao', 'coragem', 'coral', 'corcel', 'corda', 'cordao', 'cordilheira',
  'coreto', 'corisco', 'corneta', 'coroa', 'corpo', 'corrego', 'correia', 'corrente',
  'corrida', 'coruja', 'corvo', 'costa', 'costela', 'costura', 'cotia', 'cotovelo',
  'couraca', 'couro', 'couve', 'cova', 'covil', 'coxa', 'cozinha', 'cracha',
  'cratera', 'cravo', 'creme', 'crenca', 'crepusculo', 'crianca', 'criatura', 'crina',
  'crista', 'cristal', 'crivo', 'croqui', 'crosta', 'cruzeiro', 'cubo', 'cueca',
  'cuidado', 'culatra', 'culpa', 'cultivo', 'cultura', 'cume', 'cunha', 'cupim',
  'cupula', 'cura', 'curral', 'curso', 'curva', 'cuscuz', 'custo', 'cutelo',
  'dado', 'dahlia', 'dama', 'damasco', 'danca', 'dardo', 'data', 'debate',
  'deboche', 'decalque', 'decisao', 'declive', 'decoro', 'decreto', 'dedal', 'dedo',
  'defesa', 'degrau', 'deitado', 'delicia', 'delirio', 'delta', 'demora', 'dengo',
  'dente', 'dentista', 'depois', 'deposito', 'deriva', 'derrama', 'desafio', 'desenho',
  'deserto', 'desfile', 'desgaste', 'destino', 'desvio', 'detalhe', 'dever', 'devoto',
  'diadema', 'dialogo', 'diamante', 'diante', 'diario', 'dica', 'dieta', 'difusor',
  'digno', 'dilema', 'diluvio', 'dinamo', 'dinheiro', 'diodo', 'diploma', 'dique',
  'direito', 'disco', 'discurso', 'disfarce', 'disparo', 'disputa', 'diva', 'divisa',
  'dobradura', 'dobro', 'doce', 'docura', 'doenca', 'dogma', 'doido', 'domador',
  'domingo', 'dominio', 'dona', 'doninha', 'dono', 'dorsal', 'dose', 'dossel',
  'dote', 'dourado', 'doutor', 'dragao', 'drama', 'dreno', 'droga', 'ducha',
  'duelo', 'duende', 'dueto', 'duna', 'dupla', 'duque', 'duracao', 'duvida',
  'ebano', 'eclipse', 'eco', 'edicao', 'edificio', 'editor', 'edredom', 'efeito',
  'efigie', 'egito', 'egua', 'eixo', 'elastico', 'elefante', 'elegante', 'elemento',
  'elenco', 'elevador', 'elipse', 'elixir', 'elmo', 'elogio', 'embaixada', 'embale',
  'embate', 'emblema', 'emenda', 'ementa', 'emissor', 'emocao', 'empada', 'empate',
  'empenho', 'emprego', 'empresa', 'empurrao', 'encanto', 'encarte', 'enche', 'encontro',
  'encosta', 'endereco', 'energia', 'enfeite', 'enigma', 'enredo', 'ensaio', 'ensino',
  'entanto', 'entorno', 'entrada', 'entrega', 'enxada', 'enxame', 'enxoval', 'epoca',
  'equador', 'equipe', 'era', 'eremita', 'ermida', 'erosao', 'errata', 'erro',
  'erva', 'ervilha', 'esboco', 'escada', 'escala', 'escama', 'escapada', 'escarpa',
  'escova', 'escola', 'escolha', 'esconde', 'escopo', 'escora', 'escudo', 'escultor',
  'esfera', 'esfinge', 'esforco', 'esgoto', 'esgrima', 'esmalte', 'esmero', 'espaco',
  'espada', 'espalho', 'espanto', 'espectro', 'espelho', 'espera', 'espeto', 'espiga',
  'espinho', 'espiral', 'espirito', 'esponja', 'espora', 'esporte', 'espuma', 'esquema',
  'esquina', 'esquilo', 'estaca', 'estacao', 'estado', 'estagio', 'estalo', 'estampa',
  'estante', 'estatua', 'esteira', 'estepe', 'estero', 'estilo', 'estima', 'estio',
  'estofa', 'estojo', 'estopa', 'estrada', 'estrago', 'estreia', 'estrela', 'estreito',
  'estribo', 'estudo', 'estufa', 'etapa', 'eterno', 'etica', 'etiqueta', 'evento',
  'evidencia', 'exame', 'exemplo', 'exercito', 'exilio', 'exito', 'exodo', 'expresso',
  'extase', 'extremo', 'fabrica', 'fabula', 'faca', 'facanha', 'face', 'facho',
  'fada', 'fadiga', 'faixa', 'falcao', 'falda', 'falecia', 'falha', 'falsa',
  'falta', 'fama', 'familia', 'fanal', 'fantasma', 'fardo', 'farelo', 'farinha',
  'farmacia', 'farol', 'farofa', 'farpa', 'farsa', 'farta', 'fascinio', 'fase',
  'fata', 'fatia', 'fator', 'fatura', 'fauna', 'fava', 'favor', 'fazenda',
  'febre', 'fecho', 'fecula', 'feijao', 'feirao', 'feira', 'feita', 'feixe',
  'felino', 'feliz', 'feltro', 'femea', 'fenda', 'feno', 'fera', 'ferida',
  'fermento', 'feroz', 'ferrao', 'ferreiro', 'ferro', 'fervura', 'festa', 'festejo',
  'festiva', 'feto', 'feudo', 'fiala', 'fianca', 'fiapo', 'fibra', 'ficcao',
  'ficha', 'figa', 'figado', 'figo', 'figura', 'fila', 'fileira', 'filho',
  'filial', 'filme', 'filtro', 'fimbria', 'final', 'finca', 'finura', 'fio',
  'firma', 'firmeza', 'fiscal', 'fisga', 'fisica', 'fita', 'fivela', 'fixo',
  'flanco', 'flanela', 'flauta', 'flecha', 'floco', 'flor', 'flora', 'floresta',
  'florim', 'fluido', 'fluke', 'fluvial', 'fluxo', 'foca', 'foco', 'fofoca',
  'foga', 'fogao', 'fogo', 'fogueira', 'foguete', 'foice', 'folga', 'folha',
  'folheto', 'folia', 'foliao', 'fome', 'fonte', 'forca', 'forja', 'forma',
  'formiga', 'formula', 'forno', 'forro', 'forte', 'fortuna', 'forum', 'fosco',
  'fosforo', 'fossa', 'fosso', 'foto', 'foz', 'fracao', 'frade', 'fraga',
  'fralda', 'frango', 'franja', 'frasco', 'frase', 'fraude', 'freio', 'freira',
  'fresta', 'frete', 'frieza', 'friso', 'frita', 'frito', 'fronde', 'fronte',
  'frota', 'frugal', 'fruta', 'fruto', 'fuba', 'fuga', 'fugaz', 'fulgor',
  'fuligem', 'fumaca', 'fumo', 'funcao', 'funda', 'fundo', 'funil', 'furacao',
  'furado', 'furia', 'furna', 'furor', 'furo', 'fuso', 'fusta', 'futebol',
  'futuro', 'fuxico', 'fuzil', 'gabinete', 'gacela', 'gado', 'gaita', 'gaivota',
  'gala', 'galao', 'galaxia', 'galeria', 'galho', 'galinha', 'galo', 'galope',
  'gama', 'gambiarra', 'gamela', 'gancho', 'gangorra', 'ganho', 'ganso', 'garagem',
  'garapa', 'garca', 'garfo', 'gargalo', 'garganta', 'garimpo', 'garoa', 'garoto',
  'garra', 'garrafa', 'garupa', 'gasolina', 'gasto', 'gata', 'gatilho', 'gato',
  'gaucho', 'gaveta', 'gaviao', 'gaze', 'gazela', 'gazeta', 'geada', 'geiser',
  'gelado', 'geleia', 'gelo', 'gema', 'gemeo', 'gemido', 'gene', 'general',
  'genero', 'genio', 'genro', 'gente', 'gentil', 'geodo', 'geracao', 'geral',
  'gerente', 'germe', 'gesso', 'gesto', 'gibao', 'gibi', 'gigante', 'ginasio',
  'ginete', 'gingle', 'girafa', 'girassol', 'giria', 'giro', 'giz', 'glacial',
  'gloria', 'glosa', 'gnomo', 'goela', 'goiaba', 'golfe', 'golfinho', 'golpe',
  'goma', 'gomo', 'gondola', 'gongo', 'gorila', 'gorjeta', 'gorro', 'gosto',
  'gota', 'goteira', 'governante', 'gozo', 'graca', 'grade', 'gradil', 'grafo',
  'grama', 'gramado', 'grampo', 'grana', 'granada', 'grande', 'granito', 'granizo',
  'granja', 'grao', 'gratidao', 'grau', 'gravata', 'graveto', 'gravura', 'graxa',
  'grega', 'grego', 'grelha', 'gremio', 'greta', 'greve', 'grifo', 'grilo',
  'grinalda', 'gripe', 'grito', 'grota', 'grua', 'grude', 'grumo', 'grupo',
  'gruta', 'guache', 'guarda', 'guarida', 'guerra', 'guia', 'guiche', 'guizo',
  'gula', 'gume', 'guri', 'halito', 'halo', 'hangar', 'harpa', 'haste',
  'haver', 'hebra', 'helice', 'heranca', 'heroi', 'herva', 'hiato', 'hiena',
  'higiene', 'hino', 'hipica', 'hipnose', 'historia', 'hobby', 'hoje', 'holofote',
  'homem', 'homenagem', 'honra', 'hora', 'horario', 'horda', 'horizonte', 'horta',
  'hortela', 'hospede', 'hostia', 'hotel', 'hulha', 'humor', 'humus', 'huno',
  'iate', 'ibis', 'icaro', 'icone', 'idade', 'ideal', 'ideia', 'idioma',
  'idolo', 'idoso', 'iglu', 'ignicao', 'igreja', 'ilha', 'ilhao', 'ilheta',
  'ilustre', 'imagem', 'iman', 'imovel', 'impala', 'impar', 'impasse', 'impeto',
  'imposto', 'imprensa', 'impulso', 'imune', 'inalador', 'incenso', 'inchaco', 'inciso',
  'indigo', 'indio', 'indole', 'industria', 'inedito', 'inercia', 'infancia', 'inferno',
  'infixo', 'influencia', 'informe', 'ingreme', 'ingresso', 'inicio', 'injusto', 'inox',
  'inseto', 'insignia', 'instante', 'instinto', 'insumo', 'intacto', 'integra', 'intenso',
  'intento', 'interno', 'intimo', 'intruso', 'intuito', 'inundacao', 'invasao', 'invento',
  'inverno', 'inverso', 'iodo', 'ioga', 'iogurte', 'ion', 'ipe', 'irado',
  'iris', 'irmao', 'ironia', 'isca', 'isento', 'isola', 'isopor', 'istmo',
  'item', 'jabuti', 'jaca', 'jacare', 'jade', 'jaguar', 'jaleco', 'jambo',
  'janela', 'jangada', 'jantar', 'jaque', 'jaqueta', 'jardim', 'jarra', 'jarro',
  'jasmim', 'jaula', 'javali', 'jazida', 'jazigo', 'jeito', 'jejum', 'jenipapo',
  'jequitiba', 'jiboia', 'jipe', 'joelho', 'jogada', 'jogador', 'jogo', 'joia',
  'jornada', 'jornal', 'jorro', 'jovem', 'juba', 'jubilo', 'judoca', 'judo',
  'juiz', 'juizo', 'jujuba', 'jumento', 'junco', 'junta', 'junto', 'jurado',
  'jurema', 'juro', 'justa', 'justica', 'justo', 'juvenil', 'kiwi', 'labaro',
  'labio', 'labirinto', 'labor', 'labuta', 'laca', 'lacaios', 'laco', 'lacraia',
  'lacre', 'ladeira', 'lado', 'ladrilho', 'lagarta', 'lagarto', 'lago', 'lagoa',
  'lagosta', 'lagrima', 'laico', 'laivo', 'laje', 'lajeado', 'lama', 'lamaca',
  'lambari', 'lameiro', 'lamento', 'lamina', 'lampada', 'lampiao', 'lana', 'lanca',
  'lance', 'lancha', 'lanche', 'lanterna', 'lapa', 'lapela', 'lapide', 'lapis',
  'lapso', 'laranja', 'lareira', 'largo', 'largura', 'larva', 'lasca', 'laser',
  'lasso', 'lastro', 'lata', 'latido', 'latim', 'latrina', 'lauda', 'laudo',
  'lava', 'lavabo', 'lavanda', 'lavoura', 'lavra', 'lazer', 'leal', 'leao',
  'lebre', 'ledo', 'legado', 'legenda', 'legiao', 'legume', 'leilao', 'leite',
  'leito', 'leitor', 'leitura', 'lema', 'lembrete', 'leme', 'lenco', 'lencol',
  'lenda', 'lenha', 'lenho', 'lente', 'lentilha', 'lento', 'leoa', 'leopardo',
  'lepra', 'leque', 'lerdo', 'lesma', 'leste', 'letra', 'levedura', 'leveza',
  'lhama', 'liame', 'liana', 'libelula', 'liberal', 'libra', 'licao', 'licenca',
  'licor', 'lider', 'lido', 'liga', 'ligacao', 'ligeiro', 'lilas', 'lima',
  'limao', 'limbo', 'limiar', 'limite', 'limo', 'limpeza', 'lince', 'linda',
  'linfa', 'lingote', 'lingua', 'linha', 'linhagem', 'linho', 'lira', 'lirio',
  'lista', 'listra', 'litro', 'livraria', 'livro', 'lixa', 'lixo', 'lobo',
  'local', 'locao', 'locomotiva', 'lodo', 'logica', 'logo', 'loja', 'lomba',
  'lombada', 'lombo', 'lona', 'longe', 'longo', 'lontra', 'loque', 'lorde',
  'lorota', 'lotacao', 'lote', 'loteria', 'lotus', 'louca', 'loucura', 'loura',
  'louro', 'lousa', 'louvor', 'lua', 'luar', 'lubrificante', 'lucro', 'ludo',
  'lufa', 'lugar', 'lula', 'lume', 'lumiar', 'luneta', 'lupa', 'luta',
  'lutador', 'luto', 'luva', 'luxo', 'luz', 'maca', 'macaco', 'macarrao',
  'macela', 'machado', 'macho', 'macia', 'macico', 'macio', 'macumba', 'madame',
  'madeira', 'madeixa', 'madrasta', 'madrinha', 'madrugada', 'maduro', 'maestro', 'mafia',
  'magia', 'magma', 'magnata', 'magnete', 'mago', 'magoa', 'magro', 'maio',
  'maior', 'mais', 'mala', 'malha', 'malho', 'malicia', 'malta', 'malte',
  'malva', 'mamae', 'mamao', 'mambo', 'mamilo', 'mamona', 'manada', 'manancial',
  'mancada', 'manco', 'mandado', 'mandato', 'mandioca', 'mando', 'maneira', 'manejo',
  'manga', 'mangue', 'mangueira', 'manha', 'mania', 'manivela', 'manjar', 'mano',
  'mansao', 'manso', 'manta', 'manteiga', 'mantra', 'manual', 'mapa', 'maquete',
  'maquina', 'mar', 'maracuja', 'maraja', 'maratona', 'maravilha', 'marca', 'marcado',
  'marcha', 'marco', 'mare', 'maresia', 'marfim', 'margem', 'maria', 'marido',
  'marimba', 'marinha', 'mariposa', 'marisco', 'marmelo', 'marmita', 'marmore', 'marreco',
  'marrom', 'marta', 'martelo', 'martir', 'marujo', 'mascara', 'mascote', 'massa',
  'massagem', 'mastro', 'mata', 'matagal', 'mate', 'materia', 'matilha', 'matina',
  'matiz', 'mato', 'matriz', 'matuto', 'mau', 'mausoleu', 'maxila', 'maximo',
  'mazela', 'meada', 'meandro', 'mecanico', 'mecha', 'medalha', 'media', 'medico',
  'medida', 'medo', 'medula', 'megafone', 'meia', 'meigo', 'mel', 'melado',
  'melancia', 'melao', 'melhor', 'melodia', 'melro', 'membro', 'memoria', 'menina',
  'menino', 'menor', 'mensagem', 'menta', 'mente', 'mentira', 'mentor', 'menu',
  'mercado', 'merce', 'mercurio', 'merenda', 'merito', 'mergulho', 'mesa', 'mesada',
  'mescla', 'mesmo', 'mesquita', 'mestre', 'meta', 'metade', 'metal', 'meteoro',
  'metodo', 'metro', 'meu', 'mexerica', 'mexido', 'mezzo', 'miado', 'mica',
  'mico', 'micro', 'midia', 'migalha', 'migra', 'milagre', 'milha', 'milho',
  'mimo', 'mina', 'mineiro', 'minerio', 'mingau', 'minhoca', 'minimo', 'ministro',
  'minoria', 'minuto', 'miolo', 'miragem', 'mirante', 'mirim', 'mirra', 'mirtilo',
  'missa', 'missao', 'missil', 'misterio', 'misto', 'mistura', 'mito', 'mitra',
  'miudo', 'moagem', 'mobilia', 'moca', 'mocao', 'mochila', 'moco', 'moda',
  'modelo', 'moeda', 'moela', 'moenda', 'mofo', 'mogno', 'moinho', 'moita',
  'mola', 'moldura', 'mole', 'moleque', 'molho', 'molusco', 'momento', 'monarca',
  'monge', 'monitor', 'mono', 'monologo', 'monstro', 'montanha', 'monte', 'monturo',
  'morada', 'moradia', 'moral', 'morango', 'morcego', 'mordaca', 'mordida', 'moreia',
  'morena', 'morfo', 'morno', 'morro', 'morsa', 'mortadela', 'mortalha', 'morte',
  'morteiro', 'mosca', 'moscada', 'mosquete', 'mostarda', 'mosteiro', 'mostra', 'mota',
  'mote', 'motel', 'motim', 'motivo', 'moto', 'motor', 'motorista', 'mouro',
  'movel', 'mozo', 'mucama', 'muda', 'mudanca', 'mudo', 'mufa', 'mugido',
  'mula', 'mulata', 'muleta', 'mulher', 'multa', 'multidao', 'mumia', 'mundo',
  'municao', 'mural', 'muralha', 'murcho', 'muri', 'murmurio', 'muro', 'murro',
  'musa', 'musculo', 'museu', 'musgo', 'musica', 'musico', 'mutirao', 'mutuo',
  'nabo', 'nacao', 'naco', 'nada', 'nadador', 'nado', 'nafta', 'naipe',
  'namoro', 'nana', 'nanico', 'nariga', 'nariz', 'narrador', 'narval', 'nasal',
  'nascente', 'nata', 'natal', 'natura', 'nau', 'naufrago', 'nauta', 'navalha',
  'nave', 'navio', 'neblina', 'nebulosa', 'nectar', 'nega', 'negacao', 'negocio',
  'negro', 'nenem', 'neon', 'nervo', 'nervura', 'nesga', 'neta', 'neto',
  'neura', 'neutro', 'nevada', 'neve', 'nevoa', 'nicho', 'ninfa', 'ninho',
  'niquel', 'nitidez', 'nivel', 'nobre', 'nocao', 'noite', 'noiva', 'noivo',
  'nomade', 'nome', 'nona', 'nono', 'nora', 'nordeste', 'norma', 'norte',
  'nota', 'noticia', 'novato', 'nove', 'novela', 'novelo', 'novembro', 'noventa',
  'novidade', 'novo', 'noz', 'nuance', 'nuca', 'nucleo', 'nudez', 'nulo',
  'numero', 'nunca', 'nuvem', 'oasis', 'obeso', 'objeto', 'oblongo', 'obo',
  'obra', 'obreiro', 'abrigo', 'obscuro', 'obvio', 'ocasiao', 'ocaso', 'oceano',
  'ocelote', 'ocio', 'ocre', 'oculos', 'oculto', 'ocupado', 'ode', 'odio',
  'odor', 'oeste', 'ofensa', 'oferta', 'oficial', 'oficina', 'oficio', 'ofuro',
  'ogiva', 'ogro', 'oitava', 'oitenta', 'oito', 'ola', 'oleo', 'olhada',
  'olhar', 'olheira', 'olho', 'olimpiada', 'oliva', 'olivo', 'olmo', 'ombro',
  'omega', 'omisso', 'onca', 'onda', 'onde', 'onibus', 'onix', 'ontem',
  'onze', 'opaco', 'opala', 'opcao', 'opera', 'operario', 'opniao', 'oposto',
  'oracao', 'oraculo', 'orador', 'oral', 'orbita', 'orca', 'orcamento', 'ordem',
  'orelha', 'orfao', 'orgao', 'orgulho', 'oriente', 'origem', 'orla', 'ornato',
  'orquidea', 'orvalho', 'oscilar', 'osmose', 'ossada', 'osso', 'ostra', 'otario',
  'otica', 'otimo', 'ouro', 'ousadia', 'outono', 'outro', 'ouvido', 'ouvinte',
  'oval', 'ovario', 'ovelha', 'ovino', 'ovo', 'oxala', 'oxido', 'oxigenio',
  'ozonio', 'pacato', 'pacote', 'pacto', 'padaria', 'padrao', 'padre', 'padrinho',
  'pagode', 'pai', 'painel', 'paiol', 'pais', 'paisagem', 'paixao', 'paje',
  'palacio', 'paladar', 'palavra', 'palco', 'paleta', 'palha', 'palhaco', 'palheta',
  'palido', 'palito', 'palma', 'palmeira', 'palmo', 'palpite', 'pampa', 'panaca',
  'panacea', 'panca', 'pancada', 'panda', 'pandega', 'pandeiro', 'panela', 'panico',
  'pano', 'panorama', 'pantano', 'pantera', 'pao', 'papai', 'papagaio', 'papel',
  'papelao', 'papila', 'papo', 'paquete', 'par', 'parabola', 'parada', 'paraiso',
  'parapeito', 'parcela', 'pardo', 'parede', 'parelha', 'parente', 'parque', 'parreira',
  'parte', 'partida', 'partido', 'parto', 'pascoa', 'pasmo', 'passado', 'passaro',
  'passe', 'passeio', 'passo', 'pasta', 'pastel', 'pasto', 'pastor', 'pata',
  'pataco', 'patamar', 'patente', 'pateta', 'patim', 'patio', 'pato', 'patroa',
  'patrulha', 'pau', 'pausa', 'pauta', 'pavao', 'pavio', 'pavor', 'paz',
  'peao', 'peca', 'pecado', 'peconha', 'pedaco', 'pedagio', 'pedal', 'pedestal',
  'pedido', 'pedra', 'pedreira', 'pedreiro', 'pegada', 'peito', 'peixe', 'pelada',
  'pele', 'peleja', 'pelica', 'pelo', 'pelota', 'pelucia', 'pena', 'penacho',
  'pendao', 'pendor', 'pendulo', 'peneira', 'penedo', 'penha', 'penhor', 'peninsula',
  'penitencia', 'pena', 'pensao', 'pente', 'penugem', 'pepino', 'pequeno', 'pera',
  'peralta', 'percurso', 'perda', 'perdiz', 'perdao', 'pereba', 'perene', 'perfil',
  'perfume', 'pergaminho', 'pergunta', 'perigo', 'periodo', 'perito', 'perna', 'perola',
  'persa', 'persiana', 'perto', 'perua', 'pesado', 'pesca', 'pescador', 'pescoco',
  'peso', 'pesquisa', 'pessego', 'pessoa', 'pestana', 'peste', 'petala', 'peteca',
  'peticao', 'petisco', 'petroleo', 'piada', 'piano', 'piao', 'picada', 'picante',
  'picapau', 'picareta', 'picles', 'pico', 'picole', 'piedade', 'pier', 'pijama',
  'pilao', 'pilar', 'pilha', 'piloto', 'pimenta', 'pimento', 'pinca', 'pincel',
  'pinga', 'pingo', 'pinha', 'pinhao', 'pinheiro', 'pino', 'pinta', 'pintor',
  'pintura', 'pio', 'piolho', 'pior', 'pipa', 'pipoca', 'pique', 'piramide',
  'pirata', 'pires', 'pirilampo', 'pirotecnia', 'pisada', 'piscina', 'pisco', 'piso',
  'pista', 'pistao', 'pistola', 'pitaco', 'pitada', 'pitanga', 'pitao', 'pito',
  'pixel', 'pizza', 'placa', 'placar', 'plagio', 'plaina', 'planalto', 'planeta',
  'plano', 'planta', 'plantio', 'plasma', 'plastico', 'platao', 'plateia', 'platina',
  'plebe', 'pleno', 'pluma', 'plural', 'pneu', 'pobre', 'poca', 'pocao',
  'poco', 'podador', 'poder', 'podio', 'poeira', 'poema', 'poente', 'poesia',
  'poeta', 'poetica', 'polaca', 'polar', 'polca', 'polegar', 'poleiro', 'polemica',
  'polen', 'polia', 'policia', 'polido', 'poligono', 'polimento', 'polpa', 'poltrona',
  'polvora', 'polvo', 'pomada', 'pomar', 'pomba', 'pombo', 'pomo', 'pompa',
  'ponche', 'poncho', 'ponta', 'pontao', 'ponte', 'ponteiro', 'ponto', 'pontual',
  'populacao', 'porao', 'porca', 'porcao', 'porco', 'poro', 'pororoca', 'porta',
  'portao', 'porte', 'porteiro', 'porto', 'posse', 'posto', 'postura', 'potavel',
  'pote', 'potencia', 'potro', 'pouco', 'pouso', 'povo', 'povoado', 'praca',
  'prado', 'praga', 'praia', 'prancha', 'pranto', 'prata', 'prateleira', 'prato',
  'praxe', 'prazer', 'prazo', 'prece', 'preco', 'predio', 'prefacio', 'prego',
  'preguica', 'preludio', 'premio', 'prenda', 'prensa', 'presa', 'presenca', 'presente',
  'presidio', 'pressa', 'pressao', 'presteza', 'pretexto', 'preto', 'previsao', 'prima',
  'primavera', 'primeiro', 'primo', 'princesa', 'principe', 'principio', 'prior', 'prisma',
  'privado', 'proa', 'problema', 'processo', 'procura', 'produto', 'proeza', 'profeta',
  'programa', 'progresso', 'projeto', 'prole', 'promessa', 'pronto', 'proposta', 'prosa',
  'prospero', 'proteina', 'protesto', 'prova', 'proverbio', 'proveta', 'provincia', 'proximo',
  'prumo', 'pudim', 'pudor', 'pular', 'pulga', 'pulmao', 'pulo', 'pulsacao',
  'pulso', 'puma', 'punhal', 'punho', 'pupa', 'pupila', 'pupilo', 'pureza',
  'purgatorio', 'puro', 'purpura', 'puxao', 'quadra', 'quadrado', 'quadril', 'quadro',
  'quaglia', 'qualidade', 'quando', 'quantia', 'quarto', 'quartzo', 'quase', 'quatro',
  'quebra', 'queda', 'queijo', 'queima', 'queixa', 'queixo', 'quente', 'querela',
  'querido', 'quesito', 'questao', 'quiabo', 'quibe', 'quieto', 'quilate', 'quilha',
  'quilo', 'quimera', 'quimica', 'quina', 'quintal', 'quinto', 'quinze', 'quiosque',
  'quitute', 'quota', 'rabanete', 'rabino', 'rabisco', 'rabo', 'raca', 'racao',
  'racha', 'radar', 'radial', 'radio', 'raia', 'rainha', 'raio', 'raiva',
  'raiz', 'rajada', 'ralo', 'rama', 'ramal', 'ramalhete', 'ramo', 'rampa',
  'rancho', 'ranco', 'ranger', 'ranhura', 'rapadura', 'rapaz', 'rapidez', 'rapina',
  'raposa', 'raquete', 'raro', 'rascunho', 'rasgo', 'raspa', 'rasura', 'rata',
  'rato', 'razao', 'reacao', 'real', 'rebanho', 'rebento', 'reboque', 'recado',
  'recanto', 'receio', 'receita', 'recibo', 'recife', 'recinto', 'recital', 'recorte',
  'recreio', 'recurso', 'rede', 'redea', 'redoma', 'redondo', 'reduto', 'refem',
  'refeicao', 'refino', 'reflexo', 'reforma', 'refrao', 'refresco', 'refugio', 'rega',
  'regalo', 'regata', 'regente', 'regiao', 'regime', 'regra', 'regua', 'reino',
  'reitor', 'relampago', 'relato', 'relevo', 'reliquia', 'relogio', 'relva', 'remanso',
  'remate', 'remedio', 'remendo', 'remessa', 'remo', 'remoinho', 'remorso', 'remoto',
  'renda', 'rendicao', 'renovar', 'reparo', 'repasto', 'repente', 'repique', 'repolho',
  'repouso', 'represa', 'reptil', 'repuxo', 'requinte', 'resenha', 'reserva', 'resgate',
  'residuo', 'resina', 'resma', 'respaldo', 'respeito', 'respiro', 'resposta', 'ressaca',
  'resto', 'resumo', 'retalho', 'retidao', 'retina', 'retiro', 'retoque', 'retorno',
  'retrato', 'retrete', 'reuniao', 'revelia', 'reverso', 'reves', 'revista', 'revolta',
  'reza', 'riacho', 'riba', 'ribanceira', 'ribeira', 'ribeirao', 'rico', 'rifa',
  'rifle', 'rigidez', 'rigor', 'rima', 'rimel', 'rincao', 'ringue', 'rio',
  'ripa', 'riqueza', 'risada', 'risca', 'risco', 'riso', 'risoto', 'ritmo',
  'rito', 'ritual', 'rival', 'robalo', 'robe', 'robo', 'roca', 'rocha',
  'rochedo', 'rocio', 'roda', 'rodada', 'rodape', 'rodeio', 'rodizio', 'rodo',
  'rodovia', 'roedor', 'rogo', 'rojao', 'rolamento', 'rolha', 'rolo', 'romance',
  'romano', 'rombo', 'romeiro', 'rompante', 'ronco', 'ronda', 'roque', 'rosa',
  'rosario', 'rosca', 'roseira', 'rosto', 'rota', 'rotacao', 'roteiro', 'rotina',
  'rotor', 'rotula', 'rotulo', 'roubo', 'rouco', 'roupa', 'roxo', 'rua',
  'rubi', 'rubrica', 'rude', 'ruela', 'rufo', 'ruga', 'rugido', 'ruido',
  'ruina', 'ruivo', 'rumo', 'rumor', 'runa', 'rural', 'rusga', 'rustico',
  'sabado', 'sabao', 'saber', 'sabia', 'sabido', 'sabio', 'sabor', 'sabre',
  'sabugo', 'sacada', 'sacola', 'sacro', 'sacudida', 'sadico', 'safira', 'safra',
  'saga', 'sagaz', 'sagra', 'sagu', 'saia', 'saida', 'saibro', 'sal',
  'sala', 'salada', 'salario', 'saldo', 'saleiro', 'saleta', 'salgado', 'salina',
  'saliva', 'salmo', 'salmao', 'saloon', 'salsa', 'salto', 'salva', 'salvador',
  'samba', 'sanacao', 'sanatorio', 'sandalia', 'sanfona', 'sangue', 'sanha', 'sanidade',
  'santo', 'sapato', 'sapeca', 'sapo', 'saque', 'sarau', 'sarda', 'sardinha',
  'sargento', 'sarjeta', 'sarna', 'sashimi', 'satelite', 'satira', 'saudade', 'saude',
  'sauna', 'savana', 'saxofone', 'seara', 'sebo', 'seca', 'secao', 'seco',
  'secreto', 'seculo', 'seda', 'sede', 'sedento', 'sedimento', 'sedoso', 'segredo',
  'seguida', 'segundo', 'seguro', 'seio', 'seita', 'seiva', 'seixo', 'selecao',
  'selim', 'selo', 'selva', 'semana', 'semente', 'semestre', 'senado', 'senao',
  'senda', 'senha', 'senior', 'seno', 'senso', 'sentido', 'sentinela', 'separado',
  'sequela', 'sequoia', 'serao', 'sereno', 'seresta', 'seriado', 'serie', 'seringa',
  'serio', 'sermao', 'serpente', 'serra', 'serrote', 'sertanejo', 'sertao', 'servidao',
  'servico', 'servo', 'sessao', 'seta', 'sete', 'setembro', 'setenta', 'setimo',
  'setor', 'severo', 'sevicia', 'sexta', 'sexto', 'sideral', 'sifao', 'sigilo',
  'sigla', 'signo', 'silaba', 'silencio', 'silhueta', 'silica', 'silo', 'silva',
  'silvestre', 'simbolo', 'simetria', 'similar', 'simples', 'simulado', 'sinal', 'sineta',
  'singelo', 'sinistro', 'sino', 'sinopse', 'sintaxe', 'sintese', 'sintoma', 'sinuoso',
  'sirene', 'siri', 'siso', 'sistema', 'sisudo', 'sitio', 'situacao', 'sobra',
  'sobrado', 'sobrancelha', 'sobre', 'sobrinho', 'sobrio', 'soca', 'social', 'socio',
  'soco', 'soda', 'sodio', 'sofa', 'sofrer', 'soja', 'sol', 'sola',
  'solapa', 'solda', 'soldado', 'soldo', 'soleira', 'solene', 'solidao', 'solido',
  'solista', 'solo', 'solta', 'solteiro', 'solucao', 'sombra', 'sombrero', 'soma',
  'somente', 'sonata', 'sonda', 'soneca', 'soneto', 'sonho', 'sono', 'sonoro',
  'sopa', 'sopro', 'soro', 'sorriso', 'sorte', 'sorteio', 'sorvete', 'sossego',
  'sotao', 'soutien', 'sova', 'suave', 'subida', 'subito', 'sublime', 'subsolo',
  'suburbio', 'sucata', 'sucesso', 'suco', 'sucuri', 'sudeste', 'suor', 'suporte',
  'supremo', 'surdo', 'surfe', 'surpresa', 'surra', 'surto', 'suspiro', 'susto',
  'sutileza', 'sutura', 'tabaco', 'tabela', 'taberna', 'tablado', 'tabua', 'tabuada',
  'tabu', 'taca', 'tacanha', 'tacha', 'taco', 'tactil', 'tafeta', 'tagarela',
  'taipa', 'talao', 'talco', 'talento', 'talha', 'talher', 'talho', 'talisma',
  'talo', 'tamanco', 'tamandu', 'tamanho', 'tamara', 'tambor', 'tamborim', 'tampa',
  'tampao', 'tanga', 'tangerina', 'tangente', 'tango', 'tanino', 'tanque', 'tanto',
  'tapa', 'tapera', 'tapete', 'tapume', 'taquara', 'tara', 'tarantula', 'tarde',
  'tarefa', 'tarifa', 'tarja', 'tarraxa', 'tartaruga', 'tasca', 'tatame', 'tatica',
  'tato', 'tatu', 'tatuagem', 'taverna', 'taxa', 'taxi', 'teatro', 'teca',
  'tecelao', 'tecido', 'tecla', 'teclado', 'tecnica', 'tedio', 'teia', 'teima',
  'tela', 'telefone', 'telha', 'telhado', 'telona', 'tema', 'temor', 'tempero',
  'tempestade', 'templo', 'tempo', 'temporada', 'tenaz', 'tenda', 'tendao', 'tenente',
  'tenis', 'tenor', 'tensao', 'tenso', 'tenta', 'tentativa', 'tento', 'tenue',
  'teor', 'teorema', 'teoria', 'terca', 'terceiro', 'terco', 'termica', 'termo',
  'terno', 'ternura', 'terra', 'terraco', 'terreno', 'terreo', 'terrina', 'terror',
  'tese', 'tesoura', 'tesouro', 'testa', 'teste', 'teta', 'teto', 'tetra',
  'texugo', 'textil', 'texto', 'textura', 'tiara', 'tibia', 'tico', 'tigela',
  'tigre', 'tijela', 'tijolo', 'tilapia', 'tilda', 'timao', 'timbre', 'time',
  'timidez', 'timido', 'timpano', 'tina', 'tingido', 'tino', 'tinta', 'tinteiro',
  'tinto', 'tintura', 'tio', 'tipico', 'tipo', 'tira', 'tiragem', 'tirano',
  'tiro', 'titio', 'titulo', 'toada', 'toalha', 'toca', 'tocaia', 'tocador',
  'tocha', 'toco', 'todo', 'toga', 'toldo', 'tolema', 'tolice', 'tomada',
  'tomate', 'tombo', 'tomo', 'tona', 'tonel', 'tonelada', 'tonga', 'tonico',
  'tontura', 'topazio', 'topete', 'topico', 'topo', 'toque', 'tora', 'torax',
  'torcida', 'tormento', 'tornado', 'torneio', 'torneira', 'torno', 'toro', 'torpe',
  'torpedo', 'torre', 'torrada', 'torso', 'torta', 'torto', 'tortura', 'torvelinho',
  'tosco', 'tosse', 'tostao', 'total', 'totem', 'touca', 'toupeira', 'tourada',
  'touro', 'toxina', 'traca', 'tracado', 'traco', 'tradicao', 'tradutor', 'trafego',
  'tragedia', 'trago', 'traicao', 'traje', 'trajeto', 'trama', 'trambolho', 'tramite',
  'tranca', 'tranco', 'tranquillo', 'transa', 'transito', 'trapo', 'traseira', 'traste',
  'tratado', 'trato', 'trator', 'trauma', 'trava', 'travessa', 'travesseiro', 'travessia',
  'travo', 'trecho', 'trega', 'treino', 'trem', 'tremor', 'treno', 'trepadeira',
  'tres', 'treta', 'treva', 'trevo', 'treze', 'triade', 'triangulo', 'tribo',
  'tribuna', 'tributo', 'trigo', 'trilha', 'trilho', 'trinca', 'trindade', 'trinta',
  'trio', 'tripa', 'triplo', 'tripulacao', 'tristeza', 'tritao', 'triunfo', 'troca',
  'troco', 'trofeu', 'troia', 'tromba', 'trombeta', 'trombone', 'trompa', 'tronco',
  'trono', 'tropa', 'tropeco', 'tropico', 'trote', 'trovao', 'trufa', 'trunfo',
  'truque', 'truta', 'tuba', 'tubarao', 'tubo', 'tucano', 'tufo', 'tulipa',
  'tumba', 'tumulto', 'tunel', 'tunica', 'tupinamba', 'turba', 'turbina', 'turco',
  'turfa', 'turismo', 'turista', 'turma', 'turno', 'turquesa', 'turvo', 'tussor',
  'tutano', 'tutela', 'tutor', 'ufania', 'uivo', 'ulcera', 'ultimo', 'umbral',
  'umero', 'umidade', 'umido', 'unanimidade', 'uncao', 'unha', 'uniao', 'unico',
  'unidade', 'uniforme', 'universo', 'untar', 'urano', 'urbano', 'urina', 'urna',
  'urso', 'urtiga', 'urubu', 'urze', 'usina', 'uso', 'usual', 'usura',
  'utensilio', 'utero', 'util', 'utopia', 'uva', 'vaca', 'vacina', 'vacuo',
  'vadio', 'vaga', 'vagalume', 'vagao', 'vagem', 'vagido', 'vago', 'vaidade',
  'vaivem', 'vala', 'valado', 'vale', 'valente', 'valeta', 'valia', 'valido',
  'valise', 'valor', 'valsa', 'valvula', 'vampiro', 'van', 'vandalismo', 'vanguarda',
  'vantagem', 'vao', 'vapor', 'vara', 'varanda', 'varao', 'varejo', 'vareta',
  'varga', 'varinha', 'variz', 'varzea', 'vasco', 'vasilha', 'vaso', 'vassoura',
  'vasto', 'vazao', 'vazio', 'veado', 'veda', 'vedete', 'vegetal', 'veia',
  'veiculo', 'vela', 'velame', 'veleiro', 'velha', 'velho', 'veloz', 'veludo',
  'venda', 'vendaval', 'veneno', 'venera', 'venta', 'ventania', 'vento', 'ventre',
  'ventura', 'verao', 'verba', 'verbete', 'verbo', 'verdade', 'verde', 'verdura',
  'vereda', 'verga', 'verme', 'vermelho', 'verniz', 'versao', 'verso', 'vertebra',
  'vertente', 'vertigem', 'vespa', 'vespera', 'veste', 'vestido', 'vestigio', 'veto',
  'vetor', 'veu', 'vexame', 'vez', 'via', 'viaduto', 'viagem', 'viajante',
  'viatura', 'vibora', 'vibracao', 'vice', 'vicio', 'vida', 'videira', 'video',
  'vidraca', 'vidro', 'viela', 'viga', 'vigia', 'vigilia', 'vigor', 'vila',
  'vilao', 'vilarejo', 'vime', 'vinagre', 'vinco', 'vindima', 'vinganca', 'vinha',
  'vinhedo', 'vinho', 'vinil', 'vinte', 'viola', 'violao', 'violeta', 'violino',
  'virada', 'viragem', 'virilha', 'viril', 'virtude', 'virus', 'visao', 'visconde',
  'visgo', 'visita', 'vislumbre', 'visor', 'vista', 'visto', 'vital', 'vitamina',
  'vitela', 'vitima', 'vitoria', 'vitral', 'vitrine', 'viuva', 'viva', 'viveiro',
  'vivenda', 'viver', 'vivido', 'vivo', 'vizinho', 'voador', 'voo', 'vocacao',
  'vocal', 'vodca', 'vogal', 'volante', 'volei', 'voltagem', 'volta', 'volume',
  'voluta', 'vontade', 'voragem', 'voraz', 'vortex', 'voto', 'voz', 'vulcao',
  'vulgar', 'vulto', 'xadrez', 'xale', 'xampu', 'xarope', 'xaxim', 'xerife',
  'xicara', 'xilofone', 'xingo', 'xisto', 'zaga', 'zagal', 'zangao', 'zanga',
  'zarpar', 'zebra', 'zefiro', 'zelo', 'zenite', 'zero', 'ziguezague', 'zinco',
  'ziper', 'zoada', 'zona', 'zonzo', 'zoologico', 'zoom', 'zorra', 'zumbido',
  'zurro',
];

function normalizeForBlacklist(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s\-_.]+/g, '');
}

function hasShortRepeatingBlock(pass) {
  for (let blockLen = 1; blockLen <= 4; blockLen += 1) {
    if (pass.length % blockLen !== 0) continue;
    const block = pass.slice(0, blockLen);
    if (block.repeat(pass.length / blockLen) === pass) {
      return true;
    }
  }
  return false;
}

const SEQUENCE_TRACKS = [
  '01234567890123456789',
  '98765432109876543210',
  'abcdefghijklmnopqrstuvwxyz',
  'zyxwvutsrqponmlkjihgfedcba',
  'qwertyuiopasdfghjklzxcvbnm',
  'mnbvcxzlkjhgfdsapoiuytrewq',
];

function isPureSequence(pass) {
  const normalized = normalizeForBlacklist(pass).replace(/[^a-z0-9]/g, '');
  if (normalized.length < 8) return false;
  return SEQUENCE_TRACKS.some((track) => track.includes(normalized));
}

function isDerivedFromContext(pass, contextTerms = []) {
  const normalizedPass = normalizeForBlacklist(pass);
  if (!normalizedPass) return false;

  for (const term of contextTerms) {
    const normalizedTerm = normalizeForBlacklist(term);
    if (normalizedTerm.length < 4) continue;
    if (normalizedPass === normalizedTerm) return true;
    if (normalizedPass.startsWith(normalizedTerm)) {
      const suffix = normalizedPass.slice(normalizedTerm.length);
      if (suffix.length <= 4 && /^[0-9!@#$%^&*+?]*$/.test(suffix)) {
        return true;
      }
    }
    if (normalizedPass.endsWith(normalizedTerm)) {
      const prefix = normalizedPass.slice(0, normalizedPass.length - normalizedTerm.length);
      if (prefix.length <= 4 && /^[0-9!@#$%^&*+?]*$/.test(prefix)) {
        return true;
      }
    }
  }
  return false;
}

function splitPassphraseWords(pass) {
  return pass
    .trim()
    .split(/[\s\-_./,;:]+/)
    .filter((w) => w.length >= 3);
}

function estimatePassphraseBits(pass) {
  const length = pass.length;
  if (length === 0) return 0;

  let charsetSize = 0;
  if (/[a-z]/.test(pass)) charsetSize += 26;
  if (/[A-Z]/.test(pass)) charsetSize += 26;
  if (/[0-9]/.test(pass)) charsetSize += 10;
  if (/\s/.test(pass)) charsetSize += 1;
  if (/[^a-zA-Z0-9\s]/.test(pass)) charsetSize += 32;

  const uniqueChars = new Set(pass).size;
  const diversityFactor = Math.min(1, uniqueChars / Math.min(length, 14));
  const effectiveCharset = Math.max(charsetSize, 16);
  const charBits = length * Math.log2(effectiveCharset) * (0.45 + 0.55 * diversityFactor);

  const words = splitPassphraseWords(pass);
  const distinctWords = new Set(words.map((w) => normalizeForBlacklist(w))).size;
  // Each distinct random-ish word adds meaningful passphrase entropy even when lowercase-only
  const wordBits = distinctWords >= 3 ? distinctWords * 11.5 : 0;

  return Math.round(Math.max(charBits, wordBits));
}

function getScoreLabel(score) {
  switch (score) {
    case 0:
      return 'Bloqueada';
    case 1:
      return 'Fraca';
    case 2:
      return 'Boa';
    case 3:
      return 'Forte';
    case 4:
      return 'Excelente';
    default:
      return 'Bloqueada';
  }
}

export function evaluatePassphrase(passphrase, { contextTerms = [] } = {}) {
  const pass = String(passphrase ?? '');
  const length = pass.length;
  const words = splitPassphraseWords(pass);
  const distinctWordCount = new Set(words.map((w) => normalizeForBlacklist(w))).size;
  const wordCount = distinctWordCount || (pass.trim() ? 1 : 0);
  const estimatedBits = estimatePassphraseBits(pass);

  const errors = [];
  const warnings = [];

  if (!pass || pass.trim().length === 0) {
    errors.push('Informe uma senha mestra.');
  } else {
    if (length < MIN_PASSPHRASE_LENGTH) {
      errors.push(`A senha mestra deve ter no mínimo ${MIN_PASSPHRASE_LENGTH} caracteres.`);
    }
    if (length > MAX_PASSPHRASE_LENGTH) {
      errors.push(`A senha mestra deve ter no máximo ${MAX_PASSPHRASE_LENGTH} caracteres.`);
    }

    const uniqueCount = new Set(pass).size;
    if (length >= MIN_PASSPHRASE_LENGTH && uniqueCount < MIN_UNIQUE_CHARS) {
      errors.push('A senha mestra usa poucos caracteres diferentes e é previsível.');
    } else if (length >= MIN_PASSPHRASE_LENGTH && hasShortRepeatingBlock(pass)) {
      errors.push('Evite padrões repetitivos na senha mestra.');
    }

    const normalized = normalizeForBlacklist(pass);
    if (COMMON_PASSPHRASES.has(normalized)) {
      errors.push('Essa senha é muito comum ou conhecida. Escolha outra mais imprevisível.');
    }

    if (isPureSequence(pass)) {
      errors.push('Evite sequências simples de letras, números ou teclado.');
    }

    if (isDerivedFromContext(pass, contextTerms)) {
      errors.push('Evite usar seu nome ou variações diretas dele como senha mestra.');
    }
  }

  const valid = errors.length === 0;

  let score = 0;
  if (valid) {
    if (
      (length >= 22 && estimatedBits >= 72) ||
      (distinctWordCount >= 5 && length >= 20) ||
      estimatedBits >= 85
    ) {
      score = 4;
    } else if (
      length >= RECOMMENDED_PASSPHRASE_LENGTH ||
      distinctWordCount >= 4 ||
      estimatedBits >= 60
    ) {
      score = 3;
    } else if (estimatedBits >= 46 || length >= 14) {
      score = 2;
    } else {
      score = 1;
    }

    if (length < RECOMMENDED_PASSPHRASE_LENGTH && distinctWordCount < 4) {
      warnings.push(
        `Recomendamos ${RECOMMENDED_PASSPHRASE_LENGTH} ou mais caracteres (ou uma frase-senha com 4 a 5 palavras aleatórias).`
      );
    } else if (estimatedBits < 48) {
      warnings.push('Adicione mais comprimento ou outra palavra aleatória para aumentar a segurança.');
    }
  }

  return {
    valid,
    score,
    label: getScoreLabel(score),
    length,
    wordCount,
    estimatedBits,
    errors,
    warnings,
  };
}

function getUnbiasedRandomInt(maxExclusive) {
  const maxUint32 = 0x100000000;
  const limit = maxUint32 - (maxUint32 % maxExclusive);
  const buf = new Uint32Array(1);
  let value;
  do {
    globalThis.crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % maxExclusive;
}

export function generateStrongPassphrase(wordCount = 5, separator = ' ') {
  const count = Math.max(4, Math.min(8, Number(wordCount) || 5));
  const uniqueWords = Array.from(new Set(PASSPHRASE_WORDS));

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const chosen = [];
    const usedIndices = new Set();
    while (chosen.length < count) {
      const idx = getUnbiasedRandomInt(uniqueWords.length);
      if (usedIndices.has(idx)) continue;
      usedIndices.add(idx);
      chosen.push(uniqueWords[idx]);
    }
    const candidate = chosen.join(separator);
    const assessment = evaluatePassphrase(candidate);
    if (assessment.valid && assessment.score >= 3) {
      return candidate;
    }
  }

  // Deterministic fallback check shouldn't be reached given >1000 words, but keeps contract strict
  throw new Error('Não foi possível gerar uma frase-senha forte.');
}
