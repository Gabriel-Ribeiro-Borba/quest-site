/* Quest — perguntas extras: Jogos de Tiro (FPS). */

// Veio da quest "Games de Tiro", juntada em 22/12/2026.
QMAIS('fps', [
  ['Qual empresa publica Call of Duty?', 'Activision', 'EA', 'Ubisoft', 'Sony', { d: 2 }],
  ['Qual subsérie de CoD tem o Capitão Price e a "Task Force 141"?', 'Modern Warfare', 'Black Ops', 'World at War', 'Ghosts', { d: 2 }],
  ['Qual modo de CoD tem ondas de zumbis?', 'Zombies', 'Warzone', 'Gunfight', 'Domination', { d: 1 }],
  ['Qual série de tiro da EA se passa em grandes guerras com veículos?', 'Battlefield', 'Medal of Honor', 'Halo', 'Rainbow Six', { d: 2 }],
  ['Qual jogo de tiro tático tem operadores e paredes destrutíveis?', 'Rainbow Six Siege', 'Valorant', 'CS2', 'Counter-Strike 2', { d: 2 }],
  ['Qual jogo de tiro com heróis da Blizzard tem Tracer e Mercy?', 'Overwatch', 'Apex Legends', 'Paladins', 'Valorant', { d: 2 }],
  ['Qual jogo da Valve tem Gordon Freeman e um pé de cabra?', 'Half-Life', 'Portal', 'Left 4 Dead', 'Team Fortress', { d: 2, c: 'O nome Freeman, "homem livre", e o herói que nunca fala viraram marcas da série.' }],
  ['Qual jogo da Valve usa uma arma que cria portais?', 'Portal', 'Half-Life', 'Prey', 'Bioshock', { d: 2 }],
  ['O que significa "headshot"?', 'Tiro na cabeça', 'Tiro no pé', 'Granada', 'Tiro no peito', { d: 1 }],
  ['Qual sigla indica a relação entre abates e mortes?', 'K/D', 'FPS', 'XP', 'HP', { d: 2 }]
]);

// Veio da quest "Valve, Steam e Half-Life", juntada em 22/12/2026.
QMAIS('fps', [
  ['Qual loja digital de jogos para PC pertence à Valve?', 'Steam', 'Epic Games Store', 'GOG', 'Origin', { d: 1, c: 'A Steam foi criada em 2003 para atualizar os jogos da Valve, como o Counter-Strike.' }],
  ['Qual cientista mudo de óculos e pé de cabra estrela Half-Life?', 'Gordon Freeman', 'Master Chief', 'Doomguy', 'Duke Nukem', { d: 3 }],
  ['Qual inteligência artificial vilã de Portal promete bolo?', 'GLaDOS', 'HAL 9000', 'SHODAN', 'Cortana', { d: 2 }],
  ['Qual frase de Portal virou meme sobre promessas falsas?', 'O bolo é uma mentira', 'Não há colher', 'Isso é Esparta', 'Tudo está bem agora', { d: 2, c: 'A frase estava rabiscada nas paredes escondidas dos laboratórios do jogo.' }],
  ['Qual MOBA da Valve tem um dos maiores prêmios dos eSports, o The International?', 'Dota 2', 'League of Legends', 'Smite', 'Heroes of the Storm', { d: 2 }],
  ['Qual console portátil para PC a Valve lançou em 2022?', 'Steam Deck', 'Switch', 'ROG Ally', 'PS Vita', { d: 2 }],
  ['Qual promoção da Steam é famosa por descontos enormes no verão?', 'Steam Summer Sale', 'Black Friday Steam', 'Steam Days', 'Prime Day', { d: 3 }],
  ['Qual jogo cooperativo de zumbis da Valve tem quatro sobreviventes?', 'Left 4 Dead', 'Dead Rising', 'Days Gone', 'State of Decay', { d: 3 }],
  ['Qual presidente da Valve virou meme nas promoções da Steam?', 'Gabe Newell', 'Gabe Logan', 'Gabriel Knight', 'Gabe Kaplan', { d: 2 }],
  ['Qual jogo de VR da Valve de 2020 continuou a história de Half-Life?', 'Half-Life: Alyx', 'Half-Life 3', 'Half-Life: Source', 'Black Mesa', { d: 3 }]
]);

// Escritas em 22/12/2026.
QMAIS('fps', [
  // Counter-Strike e Valorant
  ['O que os terroristas plantam em Counter-Strike?', 'A C4', 'Uma mina', 'Um rastreador', 'Uma bandeira', { d: 1 }],
  ['O que os contraterroristas usam para desarmar a bomba mais rápido?', 'Um kit de desarme', 'Uma chave de fenda', 'Um rádio', 'Um martelo', { d: 2 }],
  ['Qual fuzil é o símbolo dos terroristas em Counter-Strike?', 'AK-47', 'M4A4', 'AWP', 'FAMAS', { d: 1, c: 'O AK-47 foi criado por Mikhail Kalashnikov, e o 47 é o ano do projeto, 1947.' }],
  ['Qual rifle de precisão verde elimina com um tiro em Counter-Strike?', 'AWP', 'Scout', 'AK-47', 'Galil', { d: 2 }],
  ['Qual foi o jogo de onde nasceu o mod Counter-Strike?', 'Half-Life', 'Quake', 'Doom', 'Unreal', { d: 2 }],
  ['Qual versão de Counter-Strike substituiu o CS:GO em 2023?', 'Counter-Strike 2', 'Counter-Strike Source 2', 'Counter-Strike Online', 'CS Zero', { d: 2 }],
  ['Qual mapa clássico de reféns do CS se passa em uma região com neve?', 'Office', 'Mirage', 'Dust II', 'Inferno', { d: 3 }],
  ['Qual mapa de CS lembra uma cidade italiana?', 'Inferno', 'Nuke', 'Vertigo', 'Train', { d: 3 }],
  ['Como são chamados os grandes torneios de CS?', 'Majors', 'Worlds', 'Masters', 'Grand Slams', { d: 2 }],
  ['Em qual cidade brasileira foi o primeiro Major de CS no país, em 2022?', 'Rio de Janeiro', 'São Paulo', 'Curitiba', 'Belo Horizonte', { d: 2, c: 'A torcida brasileira chamou atenção do mundo por gritar como em estádio de futebol.' }],
  ['Qual jogador brasileiro foi eleito o melhor do mundo no CS em 2016 e 2017?', 'coldzera', 'FalleN', 'fer', 'TACO', { d: 2 }],
  ['Qual organização brasileira de CS tem uma pantera negra no escudo?', 'FURIA', 'MIBR', 'Imperial', 'paiN', { d: 2 }],
  ['O que significa a sigla MIBR?', 'Made in Brazil', 'Master in Brazil', 'Mission Brazil', 'Mundial Brasil', { d: 2 }],
  ['O que os atacantes plantam em Valorant?', 'A Spike', 'A C4', 'O Core', 'O Nexus', { d: 2 }],
  ['Qual agente brasileira de Valorant usa explosivos?', 'Raze', 'Jett', 'Sage', 'Viper', { d: 2 }],
  ['De qual cidade é a Raze, de Valorant?', 'Salvador', 'Rio de Janeiro', 'São Paulo', 'Recife', { d: 2, c: 'As músicas e o jeito de falar dela foram pensados com brasileiros da equipe do jogo.' }],
  ['Qual agente de Valorant cura e revive aliados?', 'Sage', 'Reyna', 'Jett', 'Omen', { d: 2 }],
  ['Qual agente coreana de Valorant usa facas e o vento?', 'Jett', 'Sage', 'Killjoy', 'Skye', { d: 2 }],
  ['Qual agente de Valorant usa veneno?', 'Viper', 'Phoenix', 'Sova', 'Breach', { d: 2 }],
  ['Qual agente de Valorant é um arqueiro russo com drone?', 'Sova', 'Cypher', 'Omen', 'Chamber', { d: 3 }],
  ['Qual é o nome do principal torneio mundial de Valorant?', 'Champions', 'Majors', 'Worlds', 'EVO', { d: 2 }],
  // Séries clássicas
  ['Qual jogo de 1992 colocou o jogador contra nazistas em um castelo?', 'Wolfenstein 3D', 'Doom', 'Quake', 'Duke Nukem 3D', { d: 3 }],
  ['Qual empresa criou Doom, Quake e Wolfenstein 3D?', 'id Software', 'Valve', 'Bungie', 'Epic Games', { d: 3 }],
  ['Qual arma enorme de Doom é a mais forte do jogo?', 'BFG 9000', 'Railgun', 'Gravity Gun', 'Golden Gun', { d: 2, c: 'O primeiro Doom, de 1993, foi instalado em tantos computadores que ajudou a criar o gênero.' }],
  ['Qual herói loiro de óculos escuros vive soltando frases em jogo de 1996?', 'Duke Nukem', 'Master Chief', 'Serious Sam', 'Gordon Freeman', { d: 2 }],
  ['Qual jogo de Nintendo 64 de 1997 é baseado em um filme de James Bond?', 'GoldenEye 007', 'Perfect Dark', 'Turok', 'Tomorrow Never Dies', { d: 2, c: 'O famoso modo para quatro jogadores só foi criado no fim da produção.' }],
  ['Qual inteligência artificial azul acompanha Master Chief?', 'Cortana', 'GLaDOS', 'Siri', 'EDI', { d: 2, c: 'Ela emprestou o nome à antiga assistente de voz da Microsoft.' }],
  ['De qual console Halo ajudou a vender a primeira versão?', 'Xbox', 'PlayStation 2', 'GameCube', 'Dreamcast', { d: 2 }],
  ['Qual estúdio criou Halo e depois Destiny?', 'Bungie', 'Infinity Ward', 'DICE', 'Rare', { d: 2, c: 'A Bungie começou fazendo jogos para computadores da Apple.' }],
  ['Em qual guerra se passavam os primeiros Call of Duty?', 'Segunda Guerra Mundial', 'Guerra do Vietnã', 'Guerra Fria', 'Primeira Guerra Mundial', { d: 2 }],
  ['Qual personagem de Modern Warfare usa máscara de caveira?', 'Ghost', 'Price', 'Soap', 'Gaz', { d: 2 }],
  ['Qual mapa minúsculo, cheio de contêineres, é clássico de Call of Duty?', 'Shipment', 'Nuketown', 'Rust', 'Terminal', { d: 3 }],
  ['Qual mapa de Black Ops é uma cidadezinha de teste nuclear?', 'Nuketown', 'Rust', 'Shipment', 'Crash', { d: 2 }],
  ['Em qual guerra se passa Battlefield 1?', 'Primeira Guerra Mundial', 'Segunda Guerra Mundial', 'Guerra do Golfo', 'Guerra Civil', { d: 2 }],
  ['Qual cidade submersa aparece em BioShock?', 'Rapture', 'Atlantis', 'Columbia', 'Zion', { d: 3 }],
  ['Quem acompanha as Little Sisters em BioShock?', 'Os Big Daddies', 'Os Splicers', 'Os Songbirds', 'Os Combine', { d: 3 }],
  ['Qual cidade voadora aparece em BioShock Infinite?', 'Columbia', 'Rapture', 'Cloudbank', 'Laputa', { d: 3 }],
  ['Qual cientista gorila inteligente é de Overwatch?', 'Winston', 'Reinhardt', 'Roadhog', 'Doomfist', { d: 2 }],
  ['Qual herói brasileiro de Overwatch é um DJ de patins?', 'Lúcio', 'Genji', 'Junkrat', 'Hanzo', { d: 2, c: 'Lúcio é de uma comunidade do Rio de Janeiro e usa a música para curar e acelerar o time.' }],
  ['Qual jogo da Valve tem classes como Scout, Heavy e Spy?', 'Team Fortress 2', 'Left 4 Dead 2', 'Portal 2', 'Ricochet', { d: 2 }],
  ['Qual jogo de tiro da Nintendo usa tinta no lugar de balas?', 'Splatoon', 'Metroid Prime', 'ARMS', 'Pikmin', { d: 2 }],
  // Termos
  ['O que é "spawn" em um jogo de tiro?', 'O lugar onde se nasce', 'A troca de arma', 'O fim de uma rodada', 'O tiro perdido', { d: 1 }],
  ['O que é "ace" em uma rodada?', 'Eliminar todo o time rival', 'Perder sem atirar', 'Defender sozinho a base', 'Acertar o primeiro tiro', { d: 2 }],
  ['O que é "clutch"?', 'Vencer sozinho contra vários', 'Trocar de time', 'Fugir da bomba até o fim', 'Comprar armadura', { d: 2 }],
  ['O que é "bunny hop"?', 'Pular várias vezes seguidas', 'Agachar e atirar', 'Lançar uma granada para o alto', 'Correr de costas', { d: 2 }],
  ['O que é "wallhack"?', 'Trapaça para ver pelas paredes', 'Parede que pode ser destruída', 'Modo de treino', 'Mapa fechado', { d: 2 }],
  ['O que é "recoil"?', 'O recuo da arma', 'O tempo de recarga', 'O alcance do tiro', 'O som do disparo', { d: 2 }],
  ['O que é "respawn"?', 'Voltar depois de morrer', 'Recarregar a sua arma', 'Trocar de mapa', 'Pedir ajuda', { d: 1 }]
]);

// Escritas em 22/12/2026.
QMAIS('fps', [
  ['Qual agente marroquino de Valorant é um espião com câmeras?', 'Cypher', 'Omen', 'Sova', 'Breach', { d: 3 }],
  ['Qual agente alemã de Valorant usa robôs e torretas?', 'Killjoy', 'Raze', 'Skye', 'Neon', { d: 2 }],
  ['Qual agente de fogo é britânico em Valorant?', 'Phoenix', 'Brimstone', 'Chamber', 'Yoru', { d: 2 }],
  ['Qual fuzil de Valorant mata com um tiro na cabeça em qualquer distância?', 'Vandal', 'Phantom', 'Bulldog', 'Spectre', { d: 3 }],
  ['Quantas rodadas vencem uma partida de Valorant?', '13', '16', '10', '7', { d: 2 }],
  ['Quantos personagens escolhidos por time há em Overwatch 2, no modo padrão?', '5', '6', '4', '3', { d: 3 }],
  ['Qual heroína de Overwatch controla o tempo com um acelerador?', 'Tracer', 'Widowmaker', 'Mei', 'Ana', { d: 2, c: 'Tracer foi a personagem de capa do primeiro Overwatch, de 2016.' }],
  ['Qual robô de Overwatch vira metralhadora fixa?', 'Bastion', 'Zenyatta', 'Orisa', 'Echo', { d: 3 }],
  ['Qual heroína de Overwatch congela os inimigos?', 'Mei', 'Mercy', 'Pharah', 'Ashe', { d: 2 }],
  ['Quais irmãos japoneses são heróis de Overwatch?', 'Genji e Hanzo', 'Lúcio e Reaper', 'Cassidy e Ashe', 'Zarya e Mei', { d: 2 }],
  ['Qual clássico de tiro da id Software nasceu em 1996?', 'Quake', 'Unreal', 'Duke Nukem', 'Blood', { d: 2 }],
  ['Qual jogo cooperativo de 2024 é sobre espalhar a "democracia" contra insetos?', 'Helldivers 2', 'Destiny 2', 'Warframe', 'Deep Rock Galactic', { d: 3 }],
  ['Qual jogo de tiro e saque tem o robô Claptrap?', 'Borderlands', 'Destiny', 'The Division', 'Warframe', { d: 2 }],
  ['Quem é o vilão mascarado de Borderlands 2, chefe da Hyperion?', 'Handsome Jack', 'Troy', 'Typhon', 'Vaas Montenegro', { d: 3 }],
  ['Qual jogo da Bohemia simula a guerra com muito realismo?', 'Arma', 'Splatoon', 'Fortnite', 'Overwatch', { d: 3 }],
  ['Qual jogo de tiro russo se passa no metrô depois da guerra nuclear?', 'Metro 2033', 'Stalker', 'Atomic Heart', 'Escape from Tarkov', { d: 3 }],
  ['Qual jogo russo é sobre sair vivo com o equipamento?', 'Escape from Tarkov', 'Metro 2033 Redux', 'War Thunder', 'Atomic Heart', { d: 3 }]
]);

// Escritas em 22/12/2026.
QMAIS('fps', [
  ['O que é "camperar" em um jogo de tiro?', 'Ficar parado esperando o rival', 'Correr sem parar', 'Trocar tiros sempre de muito longe', 'Defender o aliado', { d: 1 }]
]);
