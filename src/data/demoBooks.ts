import type { Book } from '../types/reader';
import { countWords } from '../utils/bookParser';
import { encodeIllustrationToken } from '../utils/readerLogic';

const now = 1797190000000;

const RAW_DEMO_BOOKS: Book[] = [
  {
    id: 'demo-metamorphosis',
    title: 'The Metamorphosis',
    author: 'Franz Kafka',
    description:
      'One morning, when Gregor Samsa woke from troubled dreams, he found himself transformed in his bed into a horrible vermin.',
    format: 'EPUB',
    language: 'en',
    coverUrl: '/src/assets/images/cover_metamorphosis_1797190362699.jpg',
    coverTint: '#3f3d3b',
    chapters: [
      {
        id: 'meta-ch-1',
        title: 'Part I — The Awakening',
        paragraphs: [
          'One morning, when Gregor Samsa woke from troubled dreams, he found himself transformed in his bed into a horrible vermin. He lay on his armour-like back, and if he lifted his head a little he could see his brown belly, slightly domed and divided by arches into stiff sections.',
          'The bedding was hardly able to cover it and seemed ready to slide off any moment. His many legs, pitifully thin compared with the size of the rest of him, waved about helplessly as he looked.',
          '"What\'s happened to me?" he thought. It wasn\'t a dream. His room, a proper human room although a little too small, lay peacefully between its four familiar walls. A collection of textile samples lay spread out on the table—Samsa was a travelling salesman—and above it there hung a picture that he had recently cut out of an illustrated magazine and housed in a nice, gilded frame.',
          'It showed a lady fitted out with a fur hat and fur boa who sat upright, raising a heavy fur muff that covered the whole of her lower arm towards the viewer. Gregor then turned to look out the window at the dull weather. Drops of rain could be heard hitting the pane, which made him feel quite sad.',
          '"How about if I sleep a little bit longer and forget all this nonsense," he thought, but that was something he was unable to do because he was used to sleeping on his right, and in his present state couldn\'t get into that position. However hard he threw himself onto his right, he always rolled back to where he was.',
          'He must have tried it a hundred times, shut his eyes so that he wouldn\'t have to look at the floundering legs, and only stopped when he began to feel a mild, dull pain there that he had never felt before. "Oh, God," he thought, "what a strenuous career it is that I\'ve chosen! Travelling day in and day out."',
          'Doing business like this takes much more effort than doing your own business at home, and on top of that there\'s the curse of travelling, worries about making train connections, bad and irregular food, contact with different people all the time so that you can never get to know anyone or become friendly with them. It can all go to Hell!',
          'He looked over at the alarm clock, ticking on the chest of drawers. "God in Heaven!" he thought. It was half past six and the hands were quietly moving forwards, it was even later than half past, more like quarter to seven. Had the alarm clock not rung? He could see from the bed that it had been set for four o\'clock as it should have been; it certainly must have rung.',
        ],
      },
      {
        id: 'meta-ch-2',
        title: 'Part II — Behind the Locked Door',
        paragraphs: [
          'It was not until it was getting dark that evening that Gregor awoke from his deep and coma-like sleep. He would have woken soon afterwards without any disturbance, as he felt himself sufficiently rested and wide awake, although it seemed to him as if a hurried step and a cautious closing of the door to the hall had aroused him.',
          'The electric lights in the street cast a pale sheen here and there on the ceiling and the upper parts of the furniture, but down below, where Gregor lay, it was dark. Slowly, pushing himself forward with his feelers, which he was now beginning to appreciate for the first time, he moved over to the door to see what had been happening there.',
          'His left side felt like one single long, unpleasantly tense scar, and he actually had to limp on his two rows of legs. One leg, moreover, had been severely injured during the morning\'s events—it was almost a miracle that only one had been hurt—and trailed lifelessly behind him.',
          'Only when he had reached the door did he realize what it actually was that had drawn him over to it; it was the smell of something to eat. A bowl stood there filled with fresh milk in which little slices of white bread were floating. He could almost have laughed with joy, as he was now even hungrier than in the morning.',
          'He immediately dipped his head almost up to the eyes into the milk. But he soon drew it back again in disappointment; not only did he find it difficult to eat because of his tender left side—and he could only eat with his whole panting body working together—but the milk did not taste at all nice to him anymore, although it had always been his favourite drink.',
        ],
      },
      {
        id: 'meta-ch-3',
        title: 'Part III — Twilight in the Apartment',
        paragraphs: [
          'Gregor\'s serious wound, from which he suffered for over a month—since no one dared to remove the apple, it remained in his flesh as a visible reminder—seemed by itself to have reminded even his father that Gregor was a member of the family, despite his present pathetic and repulsive shape.',
          'He was not to be treated as an enemy; on the contrary, the commandment of family duty required them to swallow their disgust and endure him, endure him and nothing more. Even though Gregor had lost some of his mobility, probably permanently, and needed several minutes to cross his room like an old invalid, he found a compensation he was quite satisfied with.',
          'Every evening, the living-room door, which he had kept his eyes fixed on for an hour or two beforehand, was opened, so that lying in the darkness of his room, invisible from the living room, he could see the whole family at the illuminated table and listen to their conversation, as it were, with universal permission.',
          'Often they sat there quietly after supper. His father fell asleep quickly in his armchair; his mother and sister urged one another to be silent; his mother bent far under the lamp and sewed fine underwear for a fashion shop; his sister, who had taken a job as a salesgirl, studied stenography and French in the evenings in hopes of eventually obtaining a better position.',
        ],
      },
    ],
    wordCount: 0,
    status: 'reading',
    currentChapterIndex: 0,
    currentPageInChapter: 0,
    scrollRatio: 0,
    progressPercent: 18,
    lastReadAt: now - 1000 * 60 * 15,
    addedAt: now - 1000 * 60 * 60 * 48,
    isBundled: true,
    tags: ['Fiction', 'Classic', 'Novella'],
  },
  {
    id: 'demo-wonderland',
    title: "Alice's Adventures in Wonderland",
    author: 'Lewis Carroll',
    description:
      'Alice falls down a rabbit hole into a subterranean fantasy world populated by peculiar, anthropomorphic creatures.',
    format: 'EPUB',
    language: 'en',
    coverUrl: '/src/assets/images/cover_wonderland_1797190361900.jpg',
    coverTint: '#234436',
    chapters: [
      {
        id: 'alice-ch-1',
        title: 'Chapter I — Down the Rabbit-Hole',
        paragraphs: [
          encodeIllustrationToken(
            '/src/assets/images/cover_wonderland_1797190361900.jpg',
            '',
          ),
          'Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it, "and what is the use of a book," thought Alice "without pictures or conversations?"',
          'So she was considering in her own mind (as well as she could, for the hot day made her feel very sleepy and stupid), whether the pleasure of making a daisy-chain would be worth the trouble of getting up and picking the daisies, when suddenly a White Rabbit with pink eyes ran close by her.',
          'There was nothing so very remarkable in that; nor did Alice think it so very much out of the way to hear the Rabbit say to itself, "Oh dear! Oh dear! I shall be late!" (when she thought it over afterwards, it occurred to her that she ought to have wondered at this, but at the time it all seemed quite natural); but when the Rabbit actually took a watch out of its waistcoat-pocket, and looked at it, and then hurried on, Alice started to her feet.',
          'It flashed across her mind that she had never before seen a rabbit with either a waistcoat-pocket, or a watch to take out of it, and burning with curiosity, she ran across the field after it, and fortunately was just in time to see it pop down a large rabbit-hole under the hedge.',
          'In another moment down went Alice after it, never once considering how in the world she was to get out again. The rabbit-hole went straight on like a tunnel for some way, and then dipped suddenly down, so suddenly that Alice had not a moment to think about stopping herself before she found herself falling down a very deep well.',
          'Either the well was very deep, or she fell very slowly, for she had plenty of time as she went down to look about her and to wonder what was going to happen next. First, she tried to look down and make out what she was coming to, but it was too dark to see anything; then she looked at the sides of the well, and noticed that they were filled with cupboards and book-shelves.',
        ],
      },
      {
        id: 'alice-ch-2',
        title: 'Chapter II — The Pool of Tears',
        paragraphs: [
          '"Curiouser and curiouser!" cried Alice (she was so much surprised, that for the moment she quite forgot how to speak good English); "now I\'m opening out like the largest telescope that ever was! Good-bye, feet!" (for when she looked down at her feet, they seemed to be almost out of sight, they were getting so far off).',
          '"Oh, my poor little feet, I wonder who will put on your shoes and stockings for you now, dears? I\'m sure I shan\'t be able! I shall be a great deal too far off to trouble myself about you: you must manage the best way you can;—but I must be kind to them," thought Alice, "or perhaps they won\'t walk the way I want to go!"',
          'Just then her head struck against the roof of the hall: in fact she was now more than nine feet high, and she at once took up the little golden key and hurried off to the garden door. Poor Alice! It was as much as she could do, lying down on one side, to look through into the garden with one eye; but to get through was more hopeless than ever: she sat down and began to cry again.',
        ],
      },
      {
        id: 'alice-ch-3',
        title: 'Chapter III — Advice from a Caterpillar',
        paragraphs: [
          'The Caterpillar and Alice looked at each other for some time in silence: at last the Caterpillar took the hookah out of its mouth, and addressed her in a languid, sleepy voice. "Who are you?" said the Caterpillar.',
          'This was not an encouraging opening for a conversation. Alice replied, rather shyly, "I—I hardly know, sir, just at present—at least I know who I was when I got up this morning, but I think I must have been changed several times since then."',
          '"What do you mean by that?" said the Caterpillar sternly. "Explain yourself!" "I can\'t explain myself, I\'m afraid, sir," said Alice, "because I\'m not myself, you see." "I don\'t see," said the Caterpillar.',
        ],
      },
    ],
    wordCount: 0,
    status: 'reading',
    currentChapterIndex: 0,
    currentPageInChapter: 0,
    scrollRatio: 0,
    progressPercent: 32,
    lastReadAt: now - 1000 * 60 * 60 * 3,
    addedAt: now - 1000 * 60 * 60 * 72,
    isBundled: true,
    tags: ['Fantasy', 'Classic'],
  },
  {
    id: 'demo-art-of-war',
    title: 'The Art of War',
    author: 'Sun Tzu',
    description:
      'An ancient Chinese military treatise dating from the Late Spring and Autumn Period, translated by Lionel Giles.',
    format: 'MD',
    language: 'en',
    coverUrl: '/src/assets/images/cover_art_of_war_1797190362307.jpg',
    coverTint: '#3c454e',
    chapters: [
      {
        id: 'aow-ch-1',
        title: 'Chapter I — Laying Plans',
        paragraphs: [
          'Sun Tzu said: The art of war is of vital importance to the State. It is a matter of life and death, a road either to safety or to ruin. Hence it is a subject of inquiry which can on no account be neglected.',
          'The art of war, then, is governed by five constant factors, to be taken into account in one\'s deliberations, when seeking to determine the conditions obtaining in the field. These are: The Moral Law, Heaven, Earth, The Commander, and Method and discipline.',
          'The Moral Law causes the people to be in complete accord with their ruler, so that they will follow him regardless of their lives, undismayed by any danger. Heaven signifies night and day, cold and heat, times and seasons. Earth comprises distances, great and small; danger and security; open ground and narrow passes; the chances of life and death.',
          'The Commander stands for the virtues of wisdom, sincerity, benevolence, courage and strictness. By method and discipline are to be understood the marshaling of the army in its proper subdivisions, the graduations of rank among the officers, the maintenance of roads by which supplies may reach the army, and the control of military expenditure.',
          'All warfare is based on deception. Hence, when we are able to attack, we must seem unable; when using our forces, we must seem inactive; when we are near, we must make the enemy believe we are far away; when far away, we must make him believe we are near.',
        ],
      },
      {
        id: 'aow-ch-2',
        title: 'Chapter II — Waging War',
        paragraphs: [
          'Sun Tzu said: In the operations of war, where there are in the field a thousand swift chariots, as many heavy chariots, and a hundred thousand mail-clad soldiers, with provisions enough to carry them a thousand li, the expenditure at home and at the front, including entertainment of guests, small items such as glue and paint, and sums spent on chariots and armor, will reach the total of a thousand ounces of silver per day.',
          'When you engage in actual fighting, if victory is long in coming, then men\'s weapons will grow dull and their ardor will be damped. If you lay siege to a town, you will exhaust your strength. Again, if the campaign is protracted, the resources of the State will not be equal to the strain.',
          'Thus, though we have heard of stupid haste in war, cleverness has never been seen associated with long delays. There is no instance of a country having benefited from prolonged warfare.',
        ],
      },
      {
        id: 'aow-ch-3',
        title: 'Chapter III — Attack by Stratagem',
        paragraphs: [
          'Sun Tzu said: In the practical art of war, the best thing of all is to take the enemy\'s country whole and intact; to shatter and destroy it is not so good. So, too, it is better to recapture an army entire than to destroy it, to capture a regiment, a detachment or a company entire than to destroy them.',
          'Hence to fight and conquer in all your battles is not supreme excellence; supreme excellence consists in breaking the enemy\'s resistance without fighting. Thus the highest form of generalship is to balk the enemy\'s plans; the next best is to prevent the junction of the enemy\'s forces; the next in order is to attack the enemy\'s army in the field; and the worst policy of all is to besiege walled cities.',
          'If you know the enemy and know yourself, you need not fear the result of a hundred battles. If you know yourself but not the enemy, for every victory gained you will also suffer a defeat. If you know neither the enemy nor yourself, you will succumb in every battle.',
        ],
      },
    ],
    wordCount: 0,
    status: 'finished',
    currentChapterIndex: 2,
    currentPageInChapter: 0,
    scrollRatio: 1,
    progressPercent: 100,
    lastReadAt: now - 1000 * 60 * 60 * 24,
    addedAt: now - 1000 * 60 * 60 * 96,
    isBundled: true,
    tags: ['Philosophy', 'Strategy'],
  },
  {
    id: 'demo-frankenstein',
    title: 'Frankenstein; or, The Modern Prometheus',
    author: 'Mary Shelley',
    description:
      'Victor Frankenstein, a young scientist who creates a sapient creature in an unorthodox scientific experiment, faces the tragic consequences of ambition.',
    format: 'EPUB',
    language: 'en',
    coverUrl: '/src/assets/images/cover_frankenstein_1797190363603.jpg',
    coverTint: '#1b2b3a',
    chapters: [
      {
        id: 'frank-ch-1',
        title: 'Letter I — St. Petersburgh',
        paragraphs: [
          'You will rejoice to hear that no disaster has accompanied the commencement of an enterprise which you have regarded with such evil forebodings. I arrived here yesterday, and my first task is to assure my dear sister of my welfare and increasing confidence in the success of my undertaking.',
          'I am already far north of London, and as I walk in the streets of Petersburgh, I feel a cold northern breeze play upon my cheeks, which braces my nerves and fills me with delight. Do you understand this feeling? This breeze, which has travelled from the regions towards which I am advancing, gives me a foretaste of those icy climes.',
          'Inspirited by this wind of promise, my daydreams become more fervent and vivid. I try in vain to be persuaded that the pole is the seat of frost and desolation; it ever presents itself to my imagination as the region of beauty and delight. There, Margaret, the sun is forever visible, its broad disk just skirting the horizon and diffusing a perpetual splendour.',
        ],
      },
      {
        id: 'frank-ch-2',
        title: 'Chapter IV — The Spark of Being',
        paragraphs: [
          'From this day natural philosophy, and particularly chemistry, in the most comprehensive sense of the term, became nearly my sole occupation. I read with ardour those works, so full of genius and discrimination, which modern inquirers have written on these subjects.',
          'One of the phenomena which had peculiarly attracted my attention was the structure of the human frame, and, indeed, any animal endued with life. Whence, I often asked myself, did the principle of life proceed? It was a bold question, and one which has ever been considered as a mystery; yet with how many things are we upon the brink of becoming acquainted, if cowardice or carelessness did not restrain our inquiries.',
          'After days and nights of incredible labour and fatigue, I succeeded in discovering the cause of generation and life; nay, more, I became myself capable of bestowing animation upon lifeless matter. The astonishment which I had at first experienced on this discovery soon gave place to delight and rapture.',
        ],
      },
      {
        id: 'frank-ch-3',
        title: 'Chapter V — A Dreary Night of November',
        paragraphs: [
          'It was on a dreary night of November that I beheld the accomplishment of my toils. With an anxiety that almost amounted to agony, I collected the instruments of life around me, that I might infuse a spark of being into the lifeless thing that lay at my feet.',
          'It was already one in the morning; the rain pattered dismally against the panes, and my candle was nearly burnt out, when, by the glimmer of the half-extinguished light, I saw the dull yellow eye of the creature open; it breathed hard, and a convulsive motion agitated its limbs.',
          'How can I describe my emotions at this catastrophe, or how delineate the wretch whom with such infinite pains and care I had endeavoured to form? His limbs were in proportion, and I had selected his features as beautiful. Beautiful! Great God! His yellow skin scarcely covered the work of muscles and arteries beneath; his hair was of a lustrous black, and flowing; his teeth of a pearly whiteness.',
        ],
      },
    ],
    wordCount: 0,
    status: 'unread',
    currentChapterIndex: 0,
    currentPageInChapter: 0,
    scrollRatio: 0,
    progressPercent: 0,
    lastReadAt: now - 1000 * 60 * 60 * 120,
    addedAt: now - 1000 * 60 * 60 * 120,
    isBundled: true,
    tags: ['Gothic', 'Classic', 'Science Fiction'],
  },
  {
    id: 'demo-bilingual-world',
    title: 'Echoes Across Tongues',
    author: 'Mirza Ghalib, Rilke & Anthologists',
    description:
      'A bilingual and multilingual treasury pairing English prose with Nastaliq Urdu, Classical Arabic, Devanagari Hindi, German, and French literature.',
    format: 'EPUB',
    language: 'en, ur',
    coverTint: '#1f3a4d',
    chapters: [
      {
        id: 'bilingual-ch-1',
        title: 'Chapter 1 — English & اردو (Bilingual Nastaliq)',
        paragraphs: [
          'In classic bilingual editions, English commentary and اردو ادب (Urdu literature) sit side by side on the same line—each rendered in its own authentic script typeface.',
          'دلِ ناداں تجھے ہوا کیا ہے — آخر اس درد کی دوا کیا ہے',
          'Translation: Foolish heart, what has come over you? After all, what remedy exists for this longing? Even when Mirza Ghalib writes عشق پر زور نہیں (love obeys no command), the Urdu phrase flows in Nastaliq while the English framing remains crisp in Literata.',
          'ستاروں سے آگے جہاں اور بھی ہیں — ابھی عشق کے امتحاں اور بھی ہیں',
          'Allama Iqbal reminds the reader that beyond the stars lie countless worlds yet to be explored, and every bilingual page preserves both voices without visual compromise.',
        ],
      },
      {
        id: 'bilingual-ch-2',
        title: 'Chapter 2 — العربية (Arabic) & English',
        paragraphs: [
          'Classical Arabic calligraphy balances proportion and clarity across diacritics and ligatures:',
          'اطلبوا العلم من المهد إلى اللحد — الكتب حدائق تُحمل في الجيب.',
          'Books are gardens carried in a pocket. Notice how Arabic script switches smoothly into Amiri or Noto Naskh Arabic whenever an Arabic verse appears alongside English prose.',
        ],
      },
      {
        id: 'bilingual-ch-3',
        title: 'Chapter 3 — हिन्दी (Hindi) & English',
        paragraphs: [
          'साहित्य समाज का दर्पण है — जहाँ विचार शब्दों में ढलकर पीढ़ियों तक जीवित रहते हैं।',
          'Literature is the mirror of society: Hindi Devanagari passages automatically render in Devanagari Serif while English analysis remains in Literata.',
        ],
      },
      {
        id: 'bilingual-ch-4',
        title: 'Chapter 4 — Deutsch (German) & Français (French)',
        paragraphs: [
          'Wer jetzt kein Haus hat, baut sich keines mehr. Wer jetzt allein ist, wird es lange bleiben — Rainer Maria Rilke schrieb über den Herbst mit ruhiger Klarheit.',
          'On ne voit bien qu’avec le cœur. L’essentiel est invisible pour les yeux — Antoine de Saint-Exupéry écrivait ces lignes intemporelles en français.',
          'Whether reading a German philosophical essay, a French novel, or a bilingual English-Urdu anthology, each language keeps its natural typographic voice.',
        ],
      },
    ],
    wordCount: 0,
    status: 'reading',
    currentChapterIndex: 0,
    currentPageInChapter: 0,
    scrollRatio: 0,
    progressPercent: 12,
    lastReadAt: now - 1000 * 60 * 5,
    addedAt: now - 1000 * 60 * 60 * 12,
    isBundled: true,
    tags: ['Bilingual', 'Urdu', 'Multilingual'],
  },
];

export const DEMO_BOOKS: Book[] = RAW_DEMO_BOOKS.map((book) => ({
  ...book,
  wordCount: countWords(book.chapters),
}));
