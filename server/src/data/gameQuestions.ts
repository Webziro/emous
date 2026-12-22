import { GameTopic, GAME_QUESTIONS_PER_ROUND } from '../../../shared';

export interface ServerGameQuestion {
  id: string;
  topic: Exclude<GameTopic, 'Mixed Hardcore'>;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

export const HARD_GAME_QUESTIONS: ServerGameQuestion[] = [
  // ======================== NIGERIA & AFRICA ========================
  {
    id: 'ng-1',
    topic: 'Nigeria & Africa',
    prompt: 'Which Nigerian monarch was exiled to Calabar in 1897 following the British Punitive Expedition?',
    options: ['Oba Ovonramwen Nogbaisi', 'King Jaja of Opobo', 'Oba Kosoko of Lagos', 'Attah Ibrahim of Ebira'],
    correctIndex: 0,
  },
  {
    id: 'ng-2',
    topic: 'Nigeria & Africa',
    prompt: 'In what exact year did Nigeria switch from the Nigerian Pound to the Naira and Kobo?',
    options: ['1970', '1973', '1976', '1967'],
    correctIndex: 1,
  },
  {
    id: 'ng-3',
    topic: 'Nigeria & Africa',
    prompt: 'Which African country has never been colonized by a European power (excluding brief WWII Italian occupation)?',
    options: ['Liberia', 'Morocco', 'Ethiopia', 'Eswatini'],
    correctIndex: 2,
  },
  {
    id: 'ng-4',
    topic: 'Nigeria & Africa',
    prompt: 'Which Nigerian mathematician & computer scientist won the Gordon Bell Prize in 1989 for parallel computing?',
    options: ['Chike Obi', 'Philip Emeagwali', 'Adegoke Olubummo', 'Gabriel Oyibo'],
    correctIndex: 1,
  },
  {
    id: 'ng-5',
    topic: 'Nigeria & Africa',
    prompt: 'What is the highest mountain peak in West Africa (outside Cameroon)?',
    options: ['Chappal Waddi', 'Mount Bintumani', 'Mount Nimba', 'Idanre Hill'],
    correctIndex: 1,
  },
  {
    id: 'ng-6',
    topic: 'Nigeria & Africa',
    prompt: 'Which ancient Nigerian civilization is famous for the earliest known terracotta sculptures in sub-Saharan Africa?',
    options: ['Igbo-Ukwu', 'Nok', 'Ife', 'Owo'],
    correctIndex: 1,
  },
  {
    id: 'ng-7',
    topic: 'Nigeria & Africa',
    prompt: 'Which treaty officially ceded Lagos to the British Crown in 1861?',
    options: ['Treaty of Berlin', 'Treaty of Cession', 'Treaty of Abeokuta', 'Treaty of Lokoja'],
    correctIndex: 1,
  },
  {
    id: 'ng-8',
    topic: 'Nigeria & Africa',
    prompt: 'Who was the first indigenous Vice-Chancellor of the University of Ibadan?',
    options: ['Kenneth Dike', 'Saburi Biobaku', 'Adeoye Lambo', 'Tekena Tamuno'],
    correctIndex: 0,
  },

  // ======================== TECH & CRYPTO ========================
  {
    id: 'tc-1',
    topic: 'Tech & Crypto',
    prompt: 'What is the exact maximum number of Satoshis in one Bitcoin?',
    options: ['10,000,000', '100,000,000', '1,000,000,000', '21,000,000'],
    correctIndex: 1,
  },
  {
    id: 'tc-2',
    topic: 'Tech & Crypto',
    prompt: 'Which HTTP status code specifically indicates "429" when an API rate limit is exceeded?',
    options: ['Too Many Requests', 'Gateway Timeout', 'Precondition Failed', 'Payload Too Large'],
    correctIndex: 0,
  },
  {
    id: 'tc-3',
    topic: 'Tech & Crypto',
    prompt: 'In Git, which command creates a new commit that cleanly undoes a specific past commit without rewriting history?',
    options: ['git reset --hard', 'git rebase -i', 'git revert', 'git cherry-pick --abort'],
    correctIndex: 2,
  },
  {
    id: 'tc-4',
    topic: 'Tech & Crypto',
    prompt: 'Which consensus mechanism did Ethereum transition to during "The Merge" in September 2022?',
    options: ['Delegated Proof of Stake', 'Proof of Stake', 'Proof of Authority', 'Proof of History'],
    correctIndex: 1,
  },
  {
    id: 'tc-5',
    topic: 'Tech & Crypto',
    prompt: 'What is the worst-case time complexity of looking up a key in a balanced Binary Search Tree (AVL)?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    correctIndex: 1,
  },
  {
    id: 'tc-6',
    topic: 'Tech & Crypto',
    prompt: 'Which cryptographic hash function does Bitcoin use twice (double-hash) for block headers?',
    options: ['SHA-3', 'Keccak-256', 'SHA-256', 'BLAKE2b'],
    correctIndex: 2,
  },
  {
    id: 'tc-7',
    topic: 'Tech & Crypto',
    prompt: 'In TypeScript, which utility type constructs a type with all properties of T set to readonly?',
    options: ['Freeze<T>', 'Readonly<T>', 'Immutable<T>', 'Const<T>'],
    correctIndex: 1,
  },
  {
    id: 'tc-8',
    topic: 'Tech & Crypto',
    prompt: 'Which port number is the default for secure HTTPS traffic?',
    options: ['80', '443', '8080', '22'],
    correctIndex: 1,
  },

  // ======================== SCIENCE & LOGIC ========================
  {
    id: 'sl-1',
    topic: 'Science & Logic',
    prompt: 'Which element has the highest electrical conductivity at room temperature?',
    options: ['Gold', 'Copper', 'Silver', 'Aluminum'],
    correctIndex: 2,
  },
  {
    id: 'sl-2',
    topic: 'Science & Logic',
    prompt: 'A bat and a ball cost ₦1,100 in total. The bat costs ₦1,000 more than the ball. How much does the ball cost?',
    options: ['₦100', '₦50', '₦150', '₦25'],
    correctIndex: 1,
  },
  {
    id: 'sl-3',
    topic: 'Science & Logic',
    prompt: 'What is the only planet in our solar system that rotates clockwise on its axis (retrograde) besides Uranus?',
    options: ['Mars', 'Mercury', 'Venus', 'Neptune'],
    correctIndex: 2,
  },
  {
    id: 'sl-4',
    topic: 'Science & Logic',
    prompt: 'Roughly how many minutes does it take light from the Sun to reach Earth?',
    options: ['2.5 minutes', '8.3 minutes', '16.1 minutes', '45 seconds'],
    correctIndex: 1,
  },
  {
    id: 'sl-5',
    topic: 'Science & Logic',
    prompt: 'Which blood type is known as the universal red-cell donor?',
    options: ['AB+', 'O+', 'O-', 'AB-'],
    correctIndex: 2,
  },
  {
    id: 'sl-6',
    topic: 'Science & Logic',
    prompt: 'If 5 machines take 5 minutes to make 5 widgets, how long would 100 machines take to make 100 widgets?',
    options: ['100 minutes', '20 minutes', '5 minutes', '1 minute'],
    correctIndex: 2,
  },
  {
    id: 'sl-7',
    topic: 'Science & Logic',
    prompt: 'What is the chemical symbol for Tungsten?',
    options: ['Tg', 'Tu', 'W', 'Tn'],
    correctIndex: 2,
  },
  {
    id: 'sl-8',
    topic: 'Science & Logic',
    prompt: 'Which organelle in human cells contains its own separate circular DNA?',
    options: ['Golgi apparatus', 'Mitochondrion', 'Ribosome', 'Lysosome'],
    correctIndex: 1,
  },

  // ======================== WORLD & POLITICS ========================
  {
    id: 'wp-1',
    topic: 'World & Politics',
    prompt: 'Which city serves as the administrative seat of the African Union (AU) headquarters?',
    options: ['Nairobi', 'Addis Ababa', 'Cairo', 'Abuja'],
    correctIndex: 1,
  },
  {
    id: 'wp-2',
    topic: 'World & Politics',
    prompt: 'Which country has the most time zones when including its overseas territories?',
    options: ['Russia', 'United States', 'France', 'United Kingdom'],
    correctIndex: 2,
  },
  {
    id: 'wp-3',
    topic: 'World & Politics',
    prompt: 'In what year was the Economic Community of West African States (ECOWAS) founded by the Treaty of Lagos?',
    options: ['1963', '1975', '1981', '1990'],
    correctIndex: 1,
  },
  {
    id: 'wp-4',
    topic: 'World & Politics',
    prompt: 'Which is the smallest independent country in the world by land area?',
    options: ['Monaco', 'Nauru', 'Vatican City', 'San Marino'],
    correctIndex: 2,
  },
  {
    id: 'wp-5',
    topic: 'World & Politics',
    prompt: 'Who was the first female Prime Minister of an African country (Burundi, 1993)?',
    options: ['Ellen Johnson Sirleaf', 'Sylvie Kinigi', 'Agathe Uwilingiyimana', 'Joyce Banda'],
    correctIndex: 1,
  },
  {
    id: 'wp-6',
    topic: 'World & Politics',
    prompt: 'Which strait separates Spain from Morocco?',
    options: ['Strait of Hormuz', 'Strait of Malacca', 'Strait of Gibraltar', 'Bosphorus Strait'],
    correctIndex: 2,
  },
  {
    id: 'wp-7',
    topic: 'World & Politics',
    prompt: 'Which South American country has two official capitals: Sucre and La Paz?',
    options: ['Peru', 'Ecuador', 'Bolivia', 'Paraguay'],
    correctIndex: 2,
  },
  {
    id: 'wp-8',
    topic: 'World & Politics',
    prompt: 'Which UN agency is headquartered in Nairobi, Kenya (the only UN HQ in the Global South)?',
    options: ['UNESCO', 'UNEP', 'WHO', 'UNICEF'],
    correctIndex: 1,
  },

  // ======================== SPORTS & POP CULTURE ========================
  {
    id: 'sp-1',
    topic: 'Sports & Pop Culture',
    prompt: 'Which Nigerian footballer was the first African to win the UEFA Champions League with two different clubs?',
    options: ['Nwankwo Kanu', 'Finidi George', 'John Obi Mikel', 'None have done it with two clubs'],
    correctIndex: 3,
  },
  {
    id: 'sp-2',
    topic: 'Sports & Pop Culture',
    prompt: 'In which year did Nigeria’s Dream Team win Olympic Football Gold in Atlanta?',
    options: ['1992', '1996', '2000', '2004'],
    correctIndex: 1,
  },
  {
    id: 'sp-3',
    topic: 'Sports & Pop Culture',
    prompt: 'Which Afrobeats album by Burna Boy won the 2021 Grammy Award for Best Global Music Album?',
    options: ['African Giant', 'Twice as Tall', 'Love, Damini', 'Outside'],
    correctIndex: 1,
  },
  {
    id: 'sp-4',
    topic: 'Sports & Pop Culture',
    prompt: 'Who holds the record for the most goals scored in a single UEFA Champions League season (17 goals)?',
    options: ['Lionel Messi', 'Robert Lewandowski', 'Cristiano Ronaldo', 'Karim Benzema'],
    correctIndex: 2,
  },
  {
    id: 'sp-5',
    topic: 'Sports & Pop Culture',
    prompt: 'Which Nigerian track & field star broke the Women’s 100m Hurdles World Record in 2022?',
    options: ['Blessing Okagbare', 'Tobi Amusan', 'Ese Brume', 'Chioma Ajunwa'],
    correctIndex: 1,
  },
  {
    id: 'sp-6',
    topic: 'Sports & Pop Culture',
    prompt: 'Which studio animated "Spider-Man: Into the Spider-Verse"?',
    options: ['Pixar', 'Sony Pictures Animation', 'DreamWorks', 'Illumination'],
    correctIndex: 1,
  },
  {
    id: 'sp-7',
    topic: 'Sports & Pop Culture',
    prompt: 'Which country won the very first FIFA World Cup in 1930?',
    options: ['Brazil', 'Argentina', 'Uruguay', 'Italy'],
    correctIndex: 2,
  },
  {
    id: 'sp-8',
    topic: 'Sports & Pop Culture',
    prompt: 'How many AFCON titles have the Super Eagles of Nigeria won in total?',
    options: ['2', '3', '4', '5'],
    correctIndex: 1,
  },
];

export function pickRandomQuestions(
  topic: GameTopic,
  count: number = GAME_QUESTIONS_PER_ROUND
): ServerGameQuestion[] {
  const pool =
    topic === 'Mixed Hardcore'
      ? [...HARD_GAME_QUESTIONS]
      : HARD_GAME_QUESTIONS.filter((q) => q.topic === topic);

  const fallbackPool = pool.length >= count ? pool : [...HARD_GAME_QUESTIONS];
  for (let i = fallbackPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [fallbackPool[i], fallbackPool[j]] = [fallbackPool[j], fallbackPool[i]];
  }
  return fallbackPool.slice(0, count);
}
