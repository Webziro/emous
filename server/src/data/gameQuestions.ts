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
  // ======================== EXTRA HARDCORE SET ========================
  {
    id: 'ng-9',
    topic: 'Nigeria & Africa',
    prompt: 'Which Nigerian state has the largest landmass by square kilometers?',
    options: ['Borno', 'Niger', 'Taraba', 'Kaduna'],
    correctIndex: 1,
  },
  {
    id: 'ng-10',
    topic: 'Nigeria & Africa',
    prompt: 'In what year was Abuja officially declared Nigeria’s Federal Capital Territory (replacing Lagos)?',
    options: ['1979', '1986', '1991', '1993'],
    correctIndex: 2,
  },
  {
    id: 'ng-11',
    topic: 'Nigeria & Africa',
    prompt: 'Which river is the longest in Africa after the Nile and the Congo?',
    options: ['Zambezi River', 'Niger River', 'Orange River', 'Limpopo River'],
    correctIndex: 1,
  },
  {
    id: 'ng-12',
    topic: 'Nigeria & Africa',
    prompt: 'Who composed the music for Nigeria’s "Arise, O Compatriots" national anthem?',
    options: ['Ben Odiase', 'Lillian Jean Williams', 'Akin Euba', 'Fela Sowande'],
    correctIndex: 0,
  },
  {
    id: 'ng-13',
    topic: 'Nigeria & Africa',
    prompt: 'Which West African empire reached its peak under Mansa Musa in the 14th century?',
    options: ['Songhai Empire', 'Ghana Empire', 'Mali Empire', 'Kanem-Bornu Empire'],
    correctIndex: 2,
  },
  {
    id: 'ng-14',
    topic: 'Nigeria & Africa',
    prompt: 'Which Nigerian won the Nobel Prize in Literature in 1986?',
    options: ['Chinua Achebe', 'Wole Soyinka', 'Ben Okri', 'J.P. Clark'],
    correctIndex: 1,
  },
  {
    id: 'ng-15',
    topic: 'Nigeria & Africa',
    prompt: 'Which African lake is the deepest lake on the continent and second deepest in the world?',
    options: ['Lake Victoria', 'Lake Malawi', 'Lake Tanganyika', 'Lake Turkana'],
    correctIndex: 2,
  },
  {
    id: 'ng-16',
    topic: 'Nigeria & Africa',
    prompt: 'What was the name of the first television station in Africa, launched in Ibadan in 1959?',
    options: ['NTA', 'WNTV', 'BCOS', 'LTV'],
    correctIndex: 1,
  },
  {
    id: 'tc-9',
    topic: 'Tech & Crypto',
    prompt: 'In Ethereum, what unit equals 10^-18 ETH?',
    options: ['Gwei', 'Finney', 'Wei', 'Szabo'],
    correctIndex: 2,
  },
  {
    id: 'tc-10',
    topic: 'Tech & Crypto',
    prompt: 'Which data structure operates strictly on a LIFO (Last In, First Out) principle?',
    options: ['Queue', 'Stack', 'Heap', 'Linked List'],
    correctIndex: 1,
  },
  {
    id: 'tc-11',
    topic: 'Tech & Crypto',
    prompt: 'What does the "C" stand for in the CAP theorem of distributed systems?',
    options: ['Concurrency', 'Consistency', 'Caching', 'Consensus'],
    correctIndex: 1,
  },
  {
    id: 'tc-12',
    topic: 'Tech & Crypto',
    prompt: 'Which Bitcoin halving interval (in blocks) cuts the block subsidy in half?',
    options: ['100,000 blocks', '210,000 blocks', '420,000 blocks', '500,000 blocks'],
    correctIndex: 1,
  },
  {
    id: 'tc-13',
    topic: 'Tech & Crypto',
    prompt: 'In SQL, which clause filters grouped rows AFTER aggregation (like COUNT or SUM)?',
    options: ['WHERE', 'GROUP BY', 'HAVING', 'DISTINCT'],
    correctIndex: 2,
  },
  {
    id: 'tc-14',
    topic: 'Tech & Crypto',
    prompt: 'Who published the original Bitcoin whitepaper in October 2008?',
    options: ['Hal Finney', 'Nick Szabo', 'Satoshi Nakamoto', 'Vitalik Buterin'],
    correctIndex: 2,
  },
  {
    id: 'tc-15',
    topic: 'Tech & Crypto',
    prompt: 'Which JavaScript array method returns a single accumulated value from left to right?',
    options: ['map()', 'filter()', 'reduce()', 'flatMap()'],
    correctIndex: 2,
  },
  {
    id: 'tc-16',
    topic: 'Tech & Crypto',
    prompt: 'Which protocol resolves human-readable domain names (like google.com) into IP addresses?',
    options: ['DHCP', 'DNS', 'ARP', 'BGP'],
    correctIndex: 1,
  },
  {
    id: 'sl-9',
    topic: 'Science & Logic',
    prompt: 'What is the only even prime number?',
    options: ['0', '2', '4', 'There is none'],
    correctIndex: 1,
  },
  {
    id: 'sl-10',
    topic: 'Science & Logic',
    prompt: 'Which vitamin is synthesized in human skin when exposed to UVB sunlight?',
    options: ['Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin K'],
    correctIndex: 2,
  },
  {
    id: 'sl-11',
    topic: 'Science & Logic',
    prompt: 'What is the approximate speed of sound in dry air at 20°C?',
    options: ['143 m/s', '343 m/s', '743 m/s', '1,200 m/s'],
    correctIndex: 1,
  },
  {
    id: 'sl-12',
    topic: 'Science & Logic',
    prompt: 'If you overtake the person in 2nd place in a race, what place are you in?',
    options: ['1st place', '2nd place', '3rd place', '4th place'],
    correctIndex: 1,
  },
  {
    id: 'sl-13',
    topic: 'Science & Logic',
    prompt: 'Which subatomic particle has virtually zero rest mass and travels at the speed of light?',
    options: ['Proton', 'Neutron', 'Photon', 'Electron'],
    correctIndex: 2,
  },
  {
    id: 'sl-14',
    topic: 'Science & Logic',
    prompt: 'How many bones are in the normal adult human body?',
    options: ['186', '206', '216', '246'],
    correctIndex: 1,
  },
  {
    id: 'sl-15',
    topic: 'Science & Logic',
    prompt: 'What is the pH value of pure neutral water at 25°C?',
    options: ['5.5', '7.0', '7.4', '8.2'],
    correctIndex: 1,
  },
  {
    id: 'sl-16',
    topic: 'Science & Logic',
    prompt: 'Which gas makes up roughly 78% of Earth’s atmosphere?',
    options: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Argon'],
    correctIndex: 2,
  },
  {
    id: 'wp-9',
    topic: 'World & Politics',
    prompt: 'Which is the only country whose national flag is neither rectangular nor square?',
    options: ['Switzerland', 'Nepal', 'Vatican City', 'Bhutan'],
    correctIndex: 1,
  },
  {
    id: 'wp-10',
    topic: 'World & Politics',
    prompt: 'In what year was the United Nations (UN) officially founded?',
    options: ['1919', '1945', '1950', '1958'],
    correctIndex: 1,
  },
  {
    id: 'wp-11',
    topic: 'World & Politics',
    prompt: 'Which European country is completely landlocked AND doubly landlocked (Wait: which Asian/European country is doubly landlocked)?',
    options: ['Austria', 'Liechtenstein', 'Hungary', 'Slovakia'],
    correctIndex: 1,
  },
  {
    id: 'wp-12',
    topic: 'World & Politics',
    prompt: 'Who was the first Secretary-General of the United Nations?',
    options: ['Dag Hammarskjöld', 'Trygve Lie', 'Kofi Annan', 'U Thant'],
    correctIndex: 1,
  },
  {
    id: 'wp-13',
    topic: 'World & Politics',
    prompt: 'Which ocean is the deepest on Earth (home to the Mariana Trench)?',
    options: ['Atlantic Ocean', 'Indian Ocean', 'Pacific Ocean', 'Southern Ocean'],
    correctIndex: 2,
  },
  {
    id: 'wp-14',
    topic: 'World & Politics',
    prompt: 'What is the capital city of Australia?',
    options: ['Sydney', 'Melbourne', 'Canberra', 'Brisbane'],
    correctIndex: 2,
  },
  {
    id: 'wp-15',
    topic: 'World & Politics',
    prompt: 'Which river flows through the most countries in the world (10 countries)?',
    options: ['Nile River', 'Amazon River', 'Danube River', 'Mekong River'],
    correctIndex: 2,
  },
  {
    id: 'wp-16',
    topic: 'World & Politics',
    prompt: 'Which country gifted the Statue of Liberty to the United States in 1886?',
    options: ['United Kingdom', 'Spain', 'France', 'Italy'],
    correctIndex: 2,
  },
  {
    id: 'sp-9',
    topic: 'Sports & Pop Culture',
    prompt: 'Which Nigerian artist became the first African solo artist to headline London’s 80,000-capacity London Stadium in 2023?',
    options: ['Wizkid', 'Davido', 'Burna Boy', 'Rema'],
    correctIndex: 2,
  },
  {
    id: 'sp-10',
    topic: 'Sports & Pop Culture',
    prompt: 'Which club has won the most UEFA Champions League titles in history?',
    options: ['AC Milan', 'Bayern Munich', 'Real Madrid', 'Liverpool'],
    correctIndex: 2,
  },
  {
    id: 'sp-11',
    topic: 'Sports & Pop Culture',
    prompt: 'In chess, which piece can NEVER land on a square of the opposite color from where it started?',
    options: ['Knight', 'Rook', 'Bishop', 'Queen'],
    correctIndex: 2,
  },
  {
    id: 'sp-12',
    topic: 'Sports & Pop Culture',
    prompt: 'Which NBA player holds the all-time career regular-season scoring record?',
    options: ['Kareem Abdul-Jabbar', 'Michael Jordan', 'LeBron James', 'Kobe Bryant'],
    correctIndex: 2,
  },
  {
    id: 'sp-13',
    topic: 'Sports & Pop Culture',
    prompt: 'Which 2019 South Korean film became the first non-English language movie to win the Oscar for Best Picture?',
    options: ['Oldboy', 'Parasite', 'Minari', 'Train to Busan'],
    correctIndex: 1,
  },
  {
    id: 'sp-14',
    topic: 'Sports & Pop Culture',
    prompt: 'How many minutes is a standard professional rugby union match (excluding stoppage time)?',
    options: ['60 minutes', '70 minutes', '80 minutes', '90 minutes'],
    correctIndex: 2,
  },
  {
    id: 'sp-15',
    topic: 'Sports & Pop Culture',
    prompt: 'Which country won the 2023 Africa Cup of Nations (AFCON) hosted in Ivory Coast?',
    options: ['Nigeria', 'Ivory Coast', 'Senegal', 'Morocco'],
    correctIndex: 1,
  },
  {
    id: 'sp-16',
    topic: 'Sports & Pop Culture',
    prompt: 'Who is the all-time top goalscorer for the Super Eagles of Nigeria?',
    options: ['Austin Jay-Jay Okocha', 'Rashidi Yekini', 'Victor Osimhen', 'Yakubu Aiyegbeni'],
    correctIndex: 1,
  },
  // ======================== FOOTBALL ========================
  {
    id: 'fb-1',
    topic: 'Football',
    prompt: 'Which African club has won the most CAF Champions League titles?',
    options: ['TP Mazembe', 'Al Ahly', 'Zamalek', 'Espérance de Tunis'],
    correctIndex: 1,
  },
  {
    id: 'fb-2',
    topic: 'Football',
    prompt: 'Who is the only African footballer ever to win the Ballon d’Or?',
    options: ['Samuel Eto’o', 'Didier Drogba', 'George Weah', 'Sadio Mané'],
    correctIndex: 2,
  },
  {
    id: 'fb-3',
    topic: 'Football',
    prompt: 'Which Premier League club went the entire 2003–04 season unbeaten ("The Invincibles")?',
    options: ['Manchester United', 'Arsenal', 'Chelsea', 'Liverpool'],
    correctIndex: 1,
  },
  {
    id: 'fb-4',
    topic: 'Football',
    prompt: 'In which country was the 2010 FIFA World Cup hosted (the first ever in Africa)?',
    options: ['Nigeria', 'Egypt', 'South Africa', 'Morocco'],
    correctIndex: 2,
  },
  {
    id: 'fb-5',
    topic: 'Football',
    prompt: 'Which player has scored the most goals in FIFA World Cup history (16 goals)?',
    options: ['Ronaldo Nazário', 'Miroslav Klose', 'Pelé', 'Kylian Mbappé'],
    correctIndex: 1,
  },
  {
    id: 'fb-6',
    topic: 'Football',
    prompt: 'Which Nigerian midfielder famously wore #10 and captained Bolton Wanderers in the Premier League?',
    options: ['Sunday Oliseh', 'Austin Jay-Jay Okocha', 'John Obi Mikel', 'Taribo West'],
    correctIndex: 1,
  },
  {
    id: 'fb-7',
    topic: 'Football',
    prompt: 'Which European club won the treble (League, Domestic Cup, Champions League) in 2022–23?',
    options: ['Real Madrid', 'Bayern Munich', 'Manchester City', 'Inter Milan'],
    correctIndex: 2,
  },
  {
    id: 'fb-8',
    topic: 'Football',
    prompt: 'How many minutes are played in standard extra time (two halves combined) in a knockout match?',
    options: ['20 minutes', '30 minutes', '40 minutes', '15 minutes'],
    correctIndex: 1,
  },
  // ======================== GEOPOLITICS ========================
  {
    id: 'gp-1',
    topic: 'Geopolitics',
    prompt: 'Which maritime chokepoint connects the Red Sea to the Gulf of Aden?',
    options: ['Strait of Hormuz', 'Bab el-Mandeb', 'Strait of Malacca', 'Suez Canal'],
    correctIndex: 1,
  },
  {
    id: 'gp-2',
    topic: 'Geopolitics',
    prompt: 'Which five countries hold permanent veto-wielding seats on the UN Security Council?',
    options: [
      'US, UK, France, Germany, Japan',
      'US, UK, France, Russia, China',
      'US, China, India, Russia, Brazil',
      'US, UK, Canada, France, Russia',
    ],
    correctIndex: 1,
  },
  {
    id: 'gp-3',
    topic: 'Geopolitics',
    prompt: 'In January 2024, which five nations officially joined BRICS as new full members (excluding Argentina which declined)?',
    options: [
      'Nigeria, Kenya, UAE, Iran, Turkey',
      'Egypt, Ethiopia, Iran, UAE, Saudi Arabia (invited)',
      'Indonesia, Mexico, Egypt, Iran, Algeria',
      'Morocco, Vietnam, Ethiopia, UAE, Qatar',
    ],
    correctIndex: 1,
  },
  {
    id: 'gp-4',
    topic: 'Geopolitics',
    prompt: 'Which African regional bloc is headquartered in Abuja, Nigeria?',
    options: ['SADC', 'EAC', 'ECOWAS', 'IGAD'],
    correctIndex: 2,
  },
  {
    id: 'gp-5',
    topic: 'Geopolitics',
    prompt: 'Roughly what percentage of global seaborne oil passes through the Strait of Hormuz?',
    options: ['About 5%', 'About 20%', 'About 55%', 'About 75%'],
    correctIndex: 1,
  },
  {
    id: 'gp-6',
    topic: 'Geopolitics',
    prompt: 'Which 2018 agreement created the African Continental Free Trade Area (AfCFTA) signed in Kigali?',
    options: ['Abuja Treaty', 'Kigali Agreement', 'Lagos Plan of Action', 'Maputo Protocol'],
    correctIndex: 1,
  },
  {
    id: 'gp-7',
    topic: 'Geopolitics',
    prompt: 'Which country is NOT a member of NATO despite being geographically in Western/Central Europe?',
    options: ['Poland', 'Austria', 'Norway', 'Portugal'],
    correctIndex: 1,
  },
  {
    id: 'gp-8',
    topic: 'Geopolitics',
    prompt: 'Which island territory in the East China Sea / Taiwan Strait is the world’s largest producer of advanced semiconductors (TSMC)?',
    options: ['Okinawa', 'Taiwan', 'Hainan', 'Luzon'],
    correctIndex: 1,
  },
  // ======================== WORLD HISTORY ========================
  {
    id: 'wh-1',
    topic: 'World History',
    prompt: 'In what year did the Berlin Wall fall, symbolizing the end of the Cold War?',
    options: ['1985', '1989', '1991', '1993'],
    correctIndex: 1,
  },
  {
    id: 'wh-2',
    topic: 'World History',
    prompt: 'Which ancient civilization built the city of Machu Picchu in the Andes Mountains?',
    options: ['Aztec', 'Maya', 'Inca', 'Olmec'],
    correctIndex: 2,
  },
  {
    id: 'wh-3',
    topic: 'World History',
    prompt: 'Who was the first Black African to become President of South Africa in 1994?',
    options: ['Desmond Tutu', 'Thabo Mbeki', 'Nelson Mandela', 'Steve Biko'],
    correctIndex: 2,
  },
  {
    id: 'wh-4',
    topic: 'World History',
    prompt: 'In what year did the 1884–1885 conference in Berlin partition Africa among European colonial powers?',
    options: ['1865', '1884', '1901', '1914'],
    correctIndex: 1,
  },
  {
    id: 'wh-5',
    topic: 'World History',
    prompt: 'Which empire was ruled by Suleiman the Magnificent in the 16th century?',
    options: ['Persian Empire', 'Ottoman Empire', 'Mughal Empire', 'Byzantine Empire'],
    correctIndex: 1,
  },
  {
    id: 'wh-6',
    topic: 'World History',
    prompt: 'Which ship sank on its maiden voyage in April 1912 after hitting an iceberg in the North Atlantic?',
    options: ['RMS Lusitania', 'RMS Titanic', 'HMHS Britannic', 'SS Andrea Doria'],
    correctIndex: 1,
  },
  {
    id: 'wh-7',
    topic: 'World History',
    prompt: 'Which African kingdom’s 14th-century stone ruins gave modern Zimbabwe its name?',
    options: ['Kingdom of Kush', 'Great Zimbabwe', 'Kingdom of Aksum', 'Benin Kingdom'],
    correctIndex: 1,
  },
  {
    id: 'wh-8',
    topic: 'World History',
    prompt: 'In what year did humans first land on the Moon during the Apollo 11 mission?',
    options: ['1965', '1969', '1971', '1973'],
    correctIndex: 1,
  },
];

export function pickRandomQuestions(
  topic: GameTopic,
  count: number = GAME_QUESTIONS_PER_ROUND,
  excludeIds: string[] = []
): ServerGameQuestion[] {
  const excludeSet = new Set(excludeIds);
  const topicPool =
    topic === 'Mixed Hardcore'
      ? [...HARD_GAME_QUESTIONS]
      : HARD_GAME_QUESTIONS.filter((q) => q.topic === topic);

  const unseenTopic = topicPool.filter((q) => !excludeSet.has(q.id));
  const seenTopic = topicPool.filter((q) => excludeSet.has(q.id));

  const shuffle = (arr: ServerGameQuestion[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  let picked = shuffle([...unseenTopic]).slice(0, count);
  if (picked.length < count) {
    const extraFromMixed = shuffle(
      HARD_GAME_QUESTIONS.filter(
        (q) => !excludeSet.has(q.id) && !picked.some((p) => p.id === q.id)
      )
    );
    picked = [...picked, ...extraFromMixed].slice(0, count);
  }
  if (picked.length < count) {
    const fallback = shuffle(
      seenTopic.filter((q) => !picked.some((p) => p.id === q.id))
    );
    picked = [...picked, ...fallback].slice(0, count);
  }
  return picked;
}
