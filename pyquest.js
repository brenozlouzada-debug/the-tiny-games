// pyquest.js — Py Quest
// Learn Python in ten tiny lessons: print, variables, math, strings, if, lists, for loops, while loops, functions and
// dictionaries. Each lesson starts with a short explanation, then six challenges: guess what the code prints, fill in
// the blank, tap the line with the bug, or put the lines in order. Everything is done with taps, so it works on a phone.
// A wrong answer costs a heart and the challenge comes back at the end of the lesson. Fewer mistakes, more stars.
// (Every challenge's answer was checked by running it in real Python.)
import { Game, roundRectPath, shuffle, FONT } from './kit.js';

/* lessons */
// t: out = what does it print? (opts[a] is the output) · fill = pick what goes in the ___ · bug = tap line a (0 is the
// first line), fixed by fix · order = put lines in order (they're listed here in the right order)
// out: what the finished program prints
const LESSONS = [
  {
    name: 'Hello, Python',
    text: 'Python is a language for giving a computer instructions. <b>print()</b> shows something on the screen. Text goes inside quotes, and Python calls it a <b>string</b>. Commas print several things at once, with a space between them.',
    code: 'print("Hello!")       # Hello!\nprint("I am", 10)     # I am 10',
    items: [
      { t: 'out', code: 'print("Hello, world!")', opts: ['Hello, world!', '"Hello, world!"', 'print Hello, world!'], a: 0, why: 'print shows what is inside the quotes, without the quotes.' },
      { t: 'fill', q: 'Show the message on the screen', code: '___("I like snakes")', opts: ['print', 'show', 'say'], a: 0, out: 'I like snakes', why: 'print is the Python word for showing something on the screen.' },
      { t: 'out', code: 'print("Hi", "Sam")', opts: ['Hi Sam', 'HiSam', 'Hi, Sam'], a: 0, why: 'A comma between things makes print put a space between them.' },
      { t: 'bug', code: 'print("Good")\nprint("morning)\nprint("everyone")', a: 1, fix: 'print("morning")', out: 'Good\nmorning\neveryone', why: 'A string needs a quote at both ends. This one never ends!' },
      { t: 'out', code: 'print(3 + 4)\nprint("3 + 4")', opts: ['7\n3 + 4', '7\n7', '3 + 4\n3 + 4'], a: 0, why: 'Without quotes Python does the math. With quotes it is just text.' },
      { t: 'order', q: 'Print Ready, then Set, then Go!', lines: ['print("Ready")', 'print("Set")', 'print("Go!")'], out: 'Ready\nSet\nGo!', why: 'Python runs the lines from top to bottom, one at a time.' },
    ],
  },
  {
    name: 'Variables',
    text: 'A <b>variable</b> is a name that holds a value, like a labelled box. <b>=</b> puts a value in the box. Giving it a new value replaces the old one.',
    code: 'pet = "cat"\nlives = 9\nprint(pet, lives)    # cat 9\nlives = lives - 1\nprint(lives)         # 8',
    items: [
      { t: 'out', code: 'pet = "cat"\nprint(pet)', opts: ['cat', 'pet', '"cat"'], a: 0, why: 'pet is a variable, so print shows the value inside it.' },
      { t: 'out', code: 'x = 5\nx = 8\nprint(x)', opts: ['8', '5', '13'], a: 0, why: 'The new value replaces the old one. x only holds 8 now.' },
      { t: 'fill', q: 'Make it print 15', code: 'score = 10\nscore = score + ___\nprint(score)', opts: ['5', '15', '10'], a: 0, out: '15', why: 'score + 5 is 10 + 5, which is 15. That goes back into score.' },
      { t: 'out', code: 'a = 2\nb = a\na = 7\nprint(b)', opts: ['2', '7', 'a'], a: 0, why: 'b got the value 2 when a was still 2. Changing a later does not change b.' },
      { t: 'bug', code: 'color = "blue"\nprint(colour)', a: 1, fix: 'print(color)', out: 'blue', why: 'Names must match exactly. colour is not the same name as color.' },
      { t: 'order', q: 'Make it print Tom is 13', lines: ['age = 12', 'age = age + 1', 'print("Tom is", age)'], out: 'Tom is 13', why: 'A variable needs a value before you can add to it or print it.' },
    ],
  },
  {
    name: 'Math',
    text: 'Python is a great calculator. <b>*</b> means times and <b>/</b> divides. <b>//</b> divides and drops anything after the dot, and <b>%</b> gives the remainder. Like at school, * and / happen before + and -.',
    code: 'print(2 + 3)     # 5\nprint(3 * 4)     # 12\nprint(7 / 2)     # 3.5\nprint(7 // 2)    # 3\nprint(7 % 2)     # 1',
    items: [
      { t: 'out', code: 'print(6 * 7)', opts: ['42', '13', '67'], a: 0, why: '* means times: 6 times 7 is 42.' },
      { t: 'out', code: 'print(9 / 2)', opts: ['4.5', '4', '4 r 1'], a: 0, why: 'One slash divides exactly, so you get 4.5.' },
      { t: 'out', code: 'print(9 // 2)', opts: ['4', '4.5', '5'], a: 0, why: 'Two slashes divide and drop the part after the dot.' },
      { t: 'out', code: 'print(10 % 3)', opts: ['1', '3', '3.33'], a: 0, why: '3 goes into 10 three times, with 1 left over. % gives the 1.' },
      { t: 'out', code: 'print(2 + 3 * 4)', opts: ['14', '20', '24'], a: 0, why: 'Times comes first: 3 * 4 is 12, then 2 + 12 is 14.' },
      { t: 'fill', q: 'Share 12 cookies between 4 kids', code: 'cookies = 12\nkids = 4\nprint(cookies ___ kids)', opts: ['//', '*', '+'], a: 0, out: '3', why: '12 // 4 shares them out: 3 cookies each.' },
    ],
  },
  {
    name: 'Strings',
    text: 'Join strings with <b>+</b>, repeat them with <b>*</b>, and count their letters with <b>len()</b>. An <b>f-string</b> (with an f before the quote) fills in variables inside {curly brackets}. The letters are numbered from 0.',
    code: 'word = "snake"\nprint(word + "s")      # snakes\nprint(len(word))       # 5\nprint(word[0])         # s\nprint(f"A {word}!")    # A snake!',
    items: [
      { t: 'out', code: 'print("ice" + "cream")', opts: ['icecream', 'ice cream', 'ice+cream'], a: 0, why: '+ glues strings together exactly, with no space.' },
      { t: 'out', code: 'print("ha" * 3)', opts: ['hahaha', 'ha3', 'ha ha ha'], a: 0, why: 'A string times a number repeats it.' },
      { t: 'out', code: 'print(len("python"))', opts: ['6', '5', '7'], a: 0, why: 'len counts the letters: p, y, t, h, o, n makes 6.' },
      { t: 'out', code: 'name = "Leo"\nprint(f"Hi {name}!")', opts: ['Hi Leo!', 'Hi {name}!', 'Hi name!'], a: 0, why: 'In an f-string, {name} is replaced by the value of name.' },
      { t: 'out', code: 'word = "snake"\nprint(word[0])', opts: ['s', 'n', 'snake'], a: 0, why: 'Counting starts at 0, so word[0] is the first letter.' },
      { t: 'bug', code: 'age = 9\nprint("I am " + age)', a: 1, fix: 'print("I am " + str(age))', out: 'I am 9', why: 'You cannot + a string and a number. str() turns the number into text first.' },
    ],
  },
  {
    name: 'Choices',
    text: '<b>if</b> runs the lines under it only when its test is True. <b>else</b> runs when it is False, and <b>elif</b> means "else if". The if line ends with a colon, and the lines inside are indented by 4 spaces. <b>==</b> checks if two things are equal.',
    code: 'temp = 30\nif temp > 25:\n    print("Hot!")\nelif temp > 15:\n    print("Nice")\nelse:\n    print("Cold")',
    items: [
      { t: 'out', code: 'x = 4\nif x > 2:\n    print("big")\nelse:\n    print("small")', opts: ['big', 'small', 'big\nsmall'], a: 0, why: '4 > 2 is True, so only the if part runs.' },
      { t: 'out', code: 'print(5 == 5)\nprint(3 > 8)', opts: ['True\nFalse', 'True\nTrue', '5\n3'], a: 0, why: 'A test gives True or False. 5 equals 5, but 3 is not bigger than 8.' },
      { t: 'fill', q: 'Check for exactly three coins', code: 'coins = 3\nif coins ___ 3:\n    print("Exactly three!")', opts: ['==', '=', '>'], a: 0, out: 'Exactly three!', why: '== compares two things. A single = puts a value in a variable.' },
      { t: 'bug', code: 'rain = True\nif rain\n    print("Umbrella!")', a: 1, fix: 'if rain:', out: 'Umbrella!', why: 'An if line has to end with a colon.' },
      { t: 'out', code: 'score = 75\nif score >= 90:\n    print("A")\nelif score >= 70:\n    print("B")\nelse:\n    print("C")', opts: ['B', 'A', 'B\nC'], a: 0, why: '75 is not 90 or more, but it is 70 or more. Once one part runs, the rest are skipped.' },
      { t: 'order', q: 'Print Go! only when the light is green', lines: ['light = "green"', 'if light == "green":', '    print("Go!")'], out: 'Go!', why: 'Set the variable first, then test it. The indented line belongs to the if.' },
    ],
  },
  {
    name: 'Lists',
    text: 'A <b>list</b> keeps many values in order, inside [square brackets]. Each spot has a number starting at 0, and -1 means the last one. <b>append()</b> adds to the end and <b>len()</b> counts the items.',
    code: 'snacks = ["apple", "nuts"]\nprint(snacks[0])      # apple\nsnacks.append("pear")\nprint(snacks[-1])     # pear\nprint(len(snacks))    # 3',
    items: [
      { t: 'out', code: 'pets = ["dog", "cat", "fish"]\nprint(pets[1])', opts: ['cat', 'dog', 'fish'], a: 0, why: 'Spots count from 0, so pets[1] is the second item.' },
      { t: 'out', code: 'nums = [4, 8, 15]\nprint(len(nums))', opts: ['3', '27', '15'], a: 0, why: 'len counts the items in the list, not their total.' },
      { t: 'out', code: 'colors = ["red", "blue"]\ncolors.append("green")\nprint(colors)', opts: ["['red', 'blue', 'green']", "['green', 'red', 'blue']", 'red blue green'], a: 0, why: 'append adds to the end. Printing a list shows its brackets too.' },
      { t: 'out', code: 'letters = ["a", "b", "c", "d"]\nprint(letters[-1])', opts: ['d', 'a', 'c'], a: 0, why: '-1 counts from the end, so it is the last item.' },
      { t: 'bug', code: 'toys = ["ball", "kite"]\nprint(toys[2])', a: 1, fix: 'print(toys[1])', out: 'kite', why: 'Two items sit in spots 0 and 1. There is no spot 2!' },
      { t: 'fill', q: 'Print the biggest number', code: 'marks = [7, 9, 5]\nprint(___(marks))', opts: ['max', 'len', 'big'], a: 0, out: '9', why: 'max finds the biggest item. len would count them instead.' },
    ],
  },
  {
    name: 'For loops',
    text: 'A <b>for</b> loop runs its indented lines once for every item in a list or a string. <b>range(3)</b> gives the numbers 0, 1 and 2, so it is handy for doing something a set number of times.',
    code: 'for fruit in ["fig", "kiwi"]:\n    print(fruit)\nfor i in range(3):\n    print(i)    # 0, then 1, then 2',
    items: [
      { t: 'out', code: 'for n in range(3):\n    print(n)', opts: ['0\n1\n2', '1\n2\n3', '0\n1\n2\n3'], a: 0, why: 'range(3) starts at 0 and stops just before 3.' },
      { t: 'out', code: 'for c in "hey":\n    print(c)', opts: ['h\ne\ny', 'hey', 'h e y'], a: 0, why: 'Looping over a string gives one letter at a time, and each print starts a new line.' },
      { t: 'out', code: 'total = 0\nfor n in [1, 2, 3]:\n    total = total + n\nprint(total)', opts: ['6', '3', '123'], a: 0, why: 'Each turn adds one number: 0 + 1 + 2 + 3 is 6.' },
      { t: 'fill', q: 'Cheer 4 times', code: 'for i in range(___):\n    print("Hooray!")', opts: ['4', '3', '5'], a: 0, out: 'Hooray!\nHooray!\nHooray!\nHooray!', why: 'range(4) gives 0, 1, 2 and 3: four turns.' },
      { t: 'out', code: 'for i in range(1, 4):\n    print(i * 10)', opts: ['10\n20\n30', '0\n10\n20', '10\n20\n30\n40'], a: 0, why: 'range(1, 4) starts at 1 and stops before 4.' },
      { t: 'bug', code: 'for i in range(2):\nprint("Wow")', a: 1, fix: '    print("Wow")', out: 'Wow\nWow', why: 'The lines inside a loop must be indented by 4 spaces.' },
    ],
  },
  {
    name: 'While loops',
    text: 'A <b>while</b> loop keeps going as long as its test is True. Make sure something changes inside, or it never stops! <b>break</b> jumps out of a loop straight away.',
    code: 'count = 3\nwhile count > 0:\n    print(count)\n    count = count - 1\nprint("Lift off!")',
    items: [
      { t: 'out', code: 'n = 1\nwhile n < 4:\n    print(n)\n    n = n + 1', opts: ['1\n2\n3', '1\n2\n3\n4', '0\n1\n2\n3'], a: 0, why: 'When n reaches 4, n < 4 is False and the loop stops.' },
      { t: 'out', code: 'x = 10\nwhile x > 5:\n    x = x - 2\nprint(x)', opts: ['4', '5', '6'], a: 0, why: 'x goes 10, 8, 6, 4. At 4 the test is False, so it prints 4.' },
      { t: 'fill', q: 'Keep playing while there are lives left', code: 'lives = 3\nwhile lives ___ 0:\n    print("Playing")\n    lives = lives - 1', opts: ['>', '<', '=='], a: 0, out: 'Playing\nPlaying\nPlaying', why: 'lives > 0 stays True for 3, 2 and 1, then stops at 0.' },
      { t: 'out', code: 'n = 0\nwhile True:\n    n = n + 1\n    if n == 3:\n        break\nprint(n)', opts: ['3', '2', 'It never stops'], a: 0, why: 'while True would go forever, but break jumps out when n is 3.' },
      { t: 'order', q: 'Count down 3, 2, 1', lines: ['n = 3', 'while n > 0:', '    print(n)', '    n = n - 1'], out: '3\n2\n1', why: 'Print first, then take one away. The other way round prints 2, 1, 0.' },
      { t: 'out', code: 'word = ""\nwhile len(word) < 3:\n    word = word + "a"\nprint(word)', opts: ['aaa', 'aa', 'aaaa'], a: 0, why: 'It adds an a until the word is 3 letters long.' },
    ],
  },
  {
    name: 'Functions',
    text: 'A <b>function</b> is a named recipe you can use again and again. <b>def</b> makes one. Values you give it go in the brackets, and <b>return</b> sends an answer back.',
    code: 'def greet(name):\n    print("Hi", name)\n\ngreet("Ana")       # Hi Ana\n\ndef double(x):\n    return x * 2\n\nprint(double(5))   # 10',
    items: [
      { t: 'out', code: 'def hi():\n    print("Hi!")\n\nhi()\nhi()', opts: ['Hi!\nHi!', 'Hi!', 'hi()\nhi()'], a: 0, why: 'Each hi() runs the function once, so it prints twice.' },
      { t: 'out', code: 'def add(a, b):\n    return a + b\n\nprint(add(2, 5))', opts: ['7', '25', 'a + b'], a: 0, why: 'a is 2 and b is 5, so the function sends back their total: 7.' },
      { t: 'fill', q: 'Send the answer back', code: 'def square(n):\n    ___ n * n\n\nprint(square(4))', opts: ['return', 'print', 'give'], a: 0, out: '16', why: 'return sends the answer back to whoever used the function.' },
      { t: 'out', code: 'def shout(word):\n    return word.upper() + "!"\n\nprint(shout("go"))', opts: ['GO!', 'go!', 'GO'], a: 0, why: 'upper() makes capitals, then + adds the !' },
      { t: 'bug', code: 'def wave():\n    print("Bye!")\n\nwav()', a: 3, fix: 'wave()', out: 'Bye!', why: 'The function is called wave. Python does not know any wav.' },
      { t: 'order', q: 'Make a function, then use it to print 8', lines: ['def plus_one(n):', '    return n + 1', 'print(plus_one(7))'], out: '8', why: 'A function has to be made with def before you can use it.' },
    ],
  },
  {
    name: 'Dictionaries',
    text: 'A <b>dictionary</b> matches keys to values, like words to their meanings. Look a value up with its key in square brackets, and add a new key the same way. Now mix everything you have learned!',
    code: 'ages = {"Ana": 9, "Ben": 11}\nprint(ages["Ben"])    # 11\nages["Cy"] = 7\nprint(len(ages))      # 3',
    items: [
      { t: 'out', code: 'pet = {"name": "Rex", "legs": 4}\nprint(pet["legs"])', opts: ['4', 'Rex', 'legs'], a: 0, why: 'pet["legs"] looks up the value for the key "legs".' },
      { t: 'out', code: 'stock = {"apples": 3}\nstock["apples"] += 2\nprint(stock["apples"])', opts: ['5', '3', '32'], a: 0, why: '+= 2 adds 2 to what is already there.' },
      { t: 'out', code: 'd = {"a": 1, "b": 2}\nprint(len(d))', opts: ['2', '4', '3'], a: 0, why: 'len counts the keys: there are two.' },
      { t: 'bug', code: 'scores = {"Ana": 10}\nprint(scores["Ben"])', a: 1, fix: 'print(scores["Ana"])', out: '10', why: 'There is no key "Ben" in this dictionary, only "Ana".' },
      { t: 'out', code: 'words = ["sun", "moon", "star"]\nfor w in words:\n    if len(w) == 4:\n        print(w.upper())', opts: ['MOON\nSTAR', 'MOON', 'SUN\nMOON\nSTAR'], a: 0, why: 'moon and star both have 4 letters, and upper() makes capitals.' },
      { t: 'fill', q: 'Add them all up', code: 'nums = [3, 6, 9]\nprint(___(nums))', opts: ['sum', 'len', 'max'], a: 0, out: '18', why: 'sum adds every item: 3 + 6 + 9 is 18.' },
    ],
  },
];
/* /lessons */

const MONO = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace';
const COL = { k: '#ff7ab8', s: '#a8e66a', n: '#ffc94a', b: '#6ad0ff', c: '#7a8aa0', p: '#e8ecf4', o: '#c8d0e0' };
const KW = new Set(['def', 'return', 'if', 'elif', 'else', 'for', 'in', 'while', 'break', 'continue', 'True', 'False', 'None', 'and', 'or', 'not', 'pass']);
const BUILTIN = new Set(['print', 'len', 'range', 'str', 'int', 'max', 'min', 'sum', 'input', 'float', 'list']);
const PROMPT = { out: 'What does this print?', fill: 'Fill in the blank', bug: 'Tap the line with the bug', order: 'Tap the lines in the right order' };
const LH = 22; // code line height
const QY = 48; // the question's first line; the code goes below it

// a line of Python cut into coloured pieces
function tokenize(line) {
  const out = [];
  const re = /(#.*$)|(___)|([fF]?"[^"]*"?|[fF]?'[^']*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(\s+)|([^\sA-Za-z_\d"'#]+)/g;
  for (let m; (m = re.exec(line));) {
    if (!m[0]) break;
    const c = m[1] ? 'c' : m[2] ? 'blank' : m[3] ? 's' : m[4] ? 'n' : m[5] ? (KW.has(m[5]) ? 'k' : BUILTIN.has(m[5]) ? 'b' : 'p') : m[7] ? 'o' : 'p';
    out.push({ s: m[0], c });
  }
  return out;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// the lesson card's code, coloured the same way, as HTML
const codeHTML = (code) => `<pre class="py-code">${code.split('\n').map((l) => tokenize(l).map((t) => (t.c === 'p' ? esc(t.s) : `<span class="py-${t.c}">${esc(t.s)}</span>`)).join('')).join('\n')}</pre>`;

export default class PyQuestGame extends Game {
  constructor(env) {
    super(env, { id: 'pyquest', bg: '#121428' });
    this.prog = this.load('progress', { stars: [] });
    this.lesson = 0;
    this.item = null;
  }

  init() {
    this.env.hud.set([['lesson', 'Lesson', 1], ['hearts', 'Hearts', '♥♥♥'], ['stars', 'Stars', this.totalStars()]]);
    this.mainBtn = { x: 20, y: 578, w: 320, h: 50, label: 'Check', color: '#7af0b0', ink: '#04261a', on: () => this.main() };
    this.notesBtn = { x: 284, y: 6, w: 62, h: 26, label: 'Notes', size: 12, color: 'rgba(255,255,255,0.14)', on: () => this.showNotes() };
    this.buttons = [this.mainBtn, this.notesBtn];
  }

  totalStars() {
    return this.prog.stars.reduce((a, b) => a + (b || 0), 0);
  }

  intro() {
    this.showLevels({
      kicker: 'Brain',
      title: 'Py Quest',
      steps: [
        'Learn <b>Python</b>, a real programming language, in ten tiny lessons. Each one starts with a short explanation.',
        'Then try six challenges: guess what code prints, fill in a blank, find the bug, or put lines in order.',
        'A wrong answer costs a heart and comes back later. Finish with fewer mistakes for more stars.',
      ],
      total: LESSONS.length,
      stars: this.prog.stars,
      onPick: (i) => {
        this.lesson = i;
        this.begin();
        this.showNotes(true);
      },
    });
  }

  pauseNote() {
    return `Lesson ${this.lesson + 1} · ${LESSONS[this.lesson].name}`;
  }

  reset() {
    const L = LESSONS[this.lesson];
    this.L = L;
    this.queue = L.items.map((it) => ({ it, again: false }));
    this.qi = 0;
    this.hearts = 3;
    this.mistakes = 0;
    this.env.hud.update('lesson', this.lesson + 1);
    this.syncHud();
    this.setItem();
  }

  syncHud() {
    this.env.hud.update('hearts', '♥'.repeat(Math.max(0, this.hearts)) || '–');
    this.env.hud.update('stars', this.totalStars());
  }

  // the lesson's explanation card (at the start, or from the Notes button)
  showNotes(first = false) {
    if (!first && this.state !== 'play') return;
    const L = this.L;
    this.state = 'brief';
    this.env.overlay.show({
      kicker: `Lesson ${this.lesson + 1} of ${LESSONS.length}`,
      title: L.name,
      text: L.text,
      html: codeHTML(L.code) + '<p class="py-note">The grey words after a <b>#</b> are comments. Python skips them; here they show what each line prints.</p>',
      buttons: [{ label: first ? 'Start the challenges' : 'Back to the challenge', primary: true, action: () => { this.state = 'play'; } }],
    });
  }

  setItem() {
    const q = this.queue[this.qi];
    this.item = q.it;
    this.again = q.again;
    this.pick = null;
    this.answered = null;
    const it = this.item;
    this.optOrder = it.opts ? shuffle(it.opts.map((_, i) => i)) : null;
    this.pool = it.lines ? shuffle(it.lines.map((_, i) => i)) : null;
    if (this.pool && this.pool.every((v, i) => v === i)) this.pool.reverse(); // never start already in order
    this.placed = [];
    this.layout();
  }

  // the code lines as shown right now
  lines() {
    const it = this.item;
    if (it.t === 'order') {
      const order = this.answered && !this.answered.ok ? it.lines.map((_, i) => i) : this.placed;
      return order.map((i) => it.lines[i]);
    }
    return it.code.split('\n');
  }

  layout() {
    const it = this.item;
    const ctx = this.ctx;
    const n = it.t === 'order' ? it.lines.length : it.code.split('\n').length;
    // code: as big as fits, up to 14px
    const longest = Math.max(...(it.t === 'order' ? it.lines : it.code.split('\n')).map((l) => l.length), 12);
    ctx.font = `600 14px ${MONO}`;
    const cw = ctx.measureText('M').width;
    this.cs = Math.min(14, (14 * 290) / (cw * longest));
    const qRows = this.wrapped(this.question(), 0, 0, 328, { size: 15, weight: 800, draw: false });
    this.codeBox = { x: 14, y: QY + (qRows - 1) * 19.5 + 22, w: 332, h: n * LH + 20 };
    let y = this.codeBox.y + this.codeBox.h + 18;
    this.opts = [];
    if (it.t === 'out') {
      for (const k of this.optOrder) {
        const rows = it.opts[k].split('\n').length;
        const h = rows * 19 + 22;
        this.opts.push({ k, x: 14, y, w: 332, h });
        y += h + 10;
      }
    } else if (it.t === 'fill') {
      ctx.font = `700 16px ${MONO}`;
      const ws = this.optOrder.map((k) => Math.max(64, ctx.measureText(it.opts[k]).width + 32));
      const total = ws.reduce((a, b) => a + b, 0) + (ws.length - 1) * 12;
      let x = (360 - total) / 2;
      this.optOrder.forEach((k, i) => {
        this.opts.push({ k, x, y, w: ws[i], h: 48 });
        x += ws[i] + 12;
      });
    } else if (it.t === 'order') {
      this.poolY = y + 22;
    }
  }

  poolRects() {
    const it = this.item;
    const left = this.pool.filter((i) => !this.placed.includes(i));
    return left.map((i, k) => ({ i, x: 14, y: this.poolY + k * 44, w: 332, h: 36, s: it.lines[i] }));
  }

  lineRect(j) {
    const b = this.codeBox;
    return { x: b.x + 4, y: b.y + 10 + j * LH, w: b.w - 8, h: LH };
  }

  ready() {
    const it = this.item;
    if (it.t === 'order') return this.placed.length === it.lines.length;
    return this.pick !== null;
  }

  down(p) {
    if (this.state !== 'play' || this.answered) return;
    const it = this.item;
    const inR = (r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    if (it.t === 'out' || it.t === 'fill') {
      const o = this.opts.find(inR);
      if (o) {
        this.pick = o.k;
        this.sfx.tick(true);
        this.env.haptic('light');
      }
    } else if (it.t === 'bug') {
      const n = it.code.split('\n').length;
      for (let j = 0; j < n; j++) {
        if (inR(this.lineRect(j)) && it.code.split('\n')[j].trim()) {
          this.pick = j;
          this.sfx.tick(true);
          this.env.haptic('light');
        }
      }
    } else if (it.t === 'order') {
      const r = this.poolRects().find(inR);
      if (r) {
        this.placed.push(r.i);
        this.sfx.tick(true);
        this.env.haptic('light');
        return;
      }
      for (let j = 0; j < this.placed.length; j++) {
        if (inR(this.lineRect(j))) {
          this.placed.splice(j, 1);
          this.sfx.back();
          return;
        }
      }
    }
  }

  key(e) {
    if (this.state !== 'play') return;
    if (e.code === 'Enter' || e.code === 'Space') {
      this.main();
      return;
    }
    const n = parseInt(e.key, 10);
    if (!this.answered && n >= 1 && this.opts && this.opts[n - 1]) {
      this.pick = this.opts[n - 1].k;
      this.sfx.tick(true);
    }
  }

  main() {
    if (this.state !== 'play') return;
    if (this.answered) this.next();
    else if (this.ready()) this.check();
  }

  check() {
    const it = this.item;
    let ok;
    if (it.t === 'order') ok = this.placed.every((v, i) => v === i);
    else ok = this.pick === it.a;
    this.answered = { ok };
    if (ok) {
      this.sfx.good(this.qi);
      this.env.haptic('success');
      this.fx.burst(180, this.codeBox.y + this.codeBox.h / 2, { count: 18, colors: ['#7af0b0', '#ffe066', '#ffffff'], speed: 180, life: 0.6, size: 3 });
    } else {
      this.mistakes++;
      this.hearts--;
      this.syncHud();
      this.sfx.wrong();
      this.env.haptic('error');
      this.shake.add(4);
      if (!this.again) this.queue.push({ it, again: true });
    }
  }

  next() {
    if (this.hearts <= 0) {
      this.fail();
      return;
    }
    this.qi++;
    if (this.qi >= this.queue.length) {
      this.complete();
      return;
    }
    this.setItem();
  }

  fail() {
    this.state = 'over';
    this.sfx.lose();
    this.env.overlay.show({
      kicker: `Lesson ${this.lesson + 1} · ${this.L.name}`,
      title: 'Out of hearts',
      text: 'Every mistake is how programmers learn. Read the lesson again and have another go!',
      buttons: [
        { label: 'Try again', primary: true, action: () => { this.begin(); this.showNotes(true); } },
        { label: 'All lessons', action: () => this.intro() },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    });
  }

  complete() {
    const stars = this.mistakes === 0 ? 3 : this.mistakes === 1 ? 2 : 1;
    this.prog.stars[this.lesson] = Math.max(this.prog.stars[this.lesson] || 0, stars);
    this.save('progress', this.prog);
    this.saveBest({ stars: this.totalStars(), lessons: this.prog.stars.filter(Boolean).length, total: LESSONS.length }, () => true);
    this.syncHud();
    this.sfx.win();
    this.env.haptic('success');
    this.fx.burst(180, 300, { count: 50, colors: ['#7af0b0', '#ffe066', '#6ad0ff', '#ff7ab8'], speed: 280, life: 1.1, size: 4 });
    this.state = 'over';
    const next = this.lesson + 1 < LESSONS.length;
    const all = this.prog.stars.filter(Boolean).length === LESSONS.length;
    this.after(0.8, () => this.env.overlay.show({
      kicker: `Lesson ${this.lesson + 1} complete`,
      title: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
      text: `${this.L.name}: ${this.mistakes ? `${this.mistakes} mistake${this.mistakes === 1 ? '' : 's'}.` : 'no mistakes at all!'}${!next && all ? ' You finished every lesson. You can read and write real Python now. Next step: try it on a computer!' : ''}`,
      buttons: [
        ...(next ? [{ label: 'Next lesson', primary: true, action: () => { this.lesson++; this.begin(); this.showNotes(true); } }] : []),
        { label: 'Play again', primary: !next, action: () => { this.begin(); this.showNotes(true); } },
        { label: 'All lessons', action: () => this.intro() },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    }));
  }

  update() {
    if (!this.mainBtn || !this.item) return;
    const ok = this.answered && this.answered.ok;
    this.mainBtn.label = this.answered ? 'Continue' : 'Check';
    this.mainBtn.color = this.answered ? (ok ? '#7af0b0' : '#ff8a9a') : '#7af0b0';
    this.mainBtn.ink = this.answered && !ok ? '#3a0612' : '#04261a';
    this.mainBtn.off = !this.answered && !this.ready();
    this.notesBtn.hidden = this.state !== 'play';
  }

  /* ---------- drawing ---------- */

  // left-aligned text wrapped to a width; returns how many lines it took
  wrapped(str, x, y, w, { size = 13, color = '#fff', weight = 700, lh = size * 1.3, font = FONT, draw = true } = {}) {
    const { ctx } = this;
    ctx.font = `${weight} ${size}px ${font}`;
    const words = str.split(' ');
    const rows = [];
    let cur = '';
    for (const wd of words) {
      const t = cur ? `${cur} ${wd}` : wd;
      if (ctx.measureText(t).width > w && cur) {
        rows.push(cur);
        cur = wd;
      } else cur = t;
    }
    if (cur) rows.push(cur);
    if (draw) {
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      rows.forEach((r, i) => ctx.fillText(r, x, y + i * lh));
    }
    return rows.length;
  }

  // one line of coloured code; blank is what to show in a ___
  codeLine(ctx, line, x, y, size, blank = null) {
    ctx.font = `600 ${size}px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    let cx = x;
    for (const t of tokenize(line)) {
      if (t.c === 'blank') {
        const s = blank ? blank.s : '   ';
        const w = Math.max(ctx.measureText('___').width + 8, ctx.measureText(s).width + 10);
        ctx.fillStyle = blank ? blank.bg : 'rgba(255,224,102,0.18)';
        ctx.beginPath();
        roundRectPath(ctx, cx, y - size * 0.75, w, size * 1.5, 5);
        ctx.fill();
        if (!blank) {
          ctx.strokeStyle = '#ffe066';
          ctx.setLineDash([4, 3]);
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = blank.fg;
          ctx.fillText(s, cx + 5, y);
        }
        cx += w + 2;
        continue;
      }
      ctx.fillStyle = COL[t.c] || COL.p;
      ctx.fillText(t.s, cx, y);
      cx += ctx.measureText(t.s).width;
    }
  }

  draw(ctx) {
    const { W } = this;
    this.fillScreen(this.vgrad(-this.ey, this.H + this.ey, ['#1c2040', '#121428', '#0c0d1c']));
    const it = this.item;
    if (!it) return;
    // progress through the lesson
    const done = this.qi + (this.answered ? 1 : 0);
    this.panel(14, 14, 260, 10, 5, 'rgba(255,255,255,0.12)');
    if (done) this.panel(14, 14, Math.max(10, (260 * done) / this.queue.length), 10, 5, '#7af0b0');
    this.wrapped(this.question(), 16, QY, 328, { size: 15, weight: 800 });
    this.drawCode(ctx);
    if (it.t === 'out' || it.t === 'fill') this.drawOpts(ctx);
    if (it.t === 'order' && !(this.answered && !this.answered.ok)) this.drawPool(ctx);
    if (this.answered) this.drawSheet(ctx);
  }

  question() {
    const it = this.item;
    const q = it.q ? (it.t === 'fill' ? `${PROMPT.fill}: ${it.q}` : it.q) : PROMPT[it.t];
    return this.again ? `Try again: ${q}` : q;
  }

  drawCode(ctx) {
    const it = this.item;
    const b = this.codeBox;
    const ans = this.answered;
    this.panel(b.x, b.y, b.w, b.h, 14, '#1a1e34', 'rgba(255,255,255,0.08)');
    const lines = this.lines();
    const n = it.t === 'order' ? it.lines.length : lines.length;
    for (let j = 0; j < n; j++) {
      const r = this.lineRect(j);
      const cy = r.y + LH / 2;
      // highlights: the line you picked, the bug, an order slot
      if (it.t === 'bug' && (this.pick === j || (ans && j === it.a))) {
        const col = ans ? (j === it.a ? (ans.ok ? 'rgba(122,240,176,0.25)' : 'rgba(255,224,102,0.25)') : 'rgba(255,90,110,0.3)') : 'rgba(255,224,102,0.22)';
        ctx.fillStyle = col;
        ctx.beginPath();
        roundRectPath(ctx, r.x, r.y + 1, r.w, r.h - 2, 6);
        ctx.fill();
      }
      if (it.t === 'order' && j >= lines.length) {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        roundRectPath(ctx, r.x + 30, r.y + 2, r.w - 34, r.h - 4, 6);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (it.t === 'order' && ans && j < lines.length) {
        ctx.fillStyle = ans.ok ? 'rgba(122,240,176,0.16)' : 'rgba(255,224,102,0.14)';
        ctx.fillRect(r.x, r.y + 1, r.w, r.h - 2);
      }
      this.text(String(j + 1), r.x + 14, cy, { size: 11, color: 'rgba(255,255,255,0.28)', weight: 700 });
      if (j >= lines.length) continue;
      let blank = null;
      if (it.t === 'fill') {
        const k = ans && !ans.ok ? it.a : this.pick;
        if (k !== null) blank = { s: it.opts[k], bg: ans ? (ans.ok ? 'rgba(122,240,176,0.3)' : 'rgba(255,224,102,0.3)') : 'rgba(255,224,102,0.25)', fg: '#ffffff' };
      }
      this.codeLine(ctx, lines[j], r.x + 30, cy, this.cs, blank);
    }
  }

  drawOpts(ctx) {
    const it = this.item;
    const ans = this.answered;
    for (const o of this.opts) {
      const picked = this.pick === o.k;
      const right = ans && o.k === it.a;
      const wrong = ans && picked && !ans.ok;
      const fill = right ? '#1e5a3e' : wrong ? '#5a1e2e' : picked ? '#2e3a6a' : 'rgba(255,255,255,0.07)';
      const edge = right ? '#7af0b0' : wrong ? '#ff8a9a' : picked ? '#8aa8ff' : 'rgba(255,255,255,0.12)';
      this.panel(o.x, o.y, o.w, o.h, 12, fill, edge);
      if (picked || right || wrong) {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = edge;
        ctx.stroke();
      }
      const rows = it.opts[o.k].split('\n');
      ctx.font = `700 ${it.t === 'fill' ? 16 : 14}px ${MONO}`;
      ctx.fillStyle = '#f0f2fa';
      ctx.textBaseline = 'middle';
      if (it.t === 'fill') {
        ctx.textAlign = 'center';
        ctx.fillText(rows[0], o.x + o.w / 2, o.y + o.h / 2);
      } else {
        ctx.textAlign = 'left';
        rows.forEach((r, i) => ctx.fillText(r, o.x + 16, o.y + 20 + i * 19));
      }
    }
  }

  drawPool(ctx) {
    const rects = this.poolRects();
    if (rects.length) this.text('Tap the next line:', 16, this.poolY - 12, { size: 12, color: 'rgba(255,255,255,0.5)', align: 'left', weight: 700 });
    for (const r of rects) {
      this.panel(r.x, r.y, r.w, r.h, 10, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.16)');
      this.codeLine(ctx, r.s, r.x + 14, r.y + r.h / 2, Math.min(this.cs, 14));
    }
    if (this.placed.length && !this.answered) this.text('Tap a line in the code to take it back', 180, this.codeBox.y + this.codeBox.h + 8, { size: 10, color: 'rgba(255,255,255,0.35)', weight: 700 });
  }

  // the answer card at the bottom: right or not, why, and what the program prints
  drawSheet(ctx) {
    const it = this.item;
    const ok = this.answered.ok;
    let answer = '';
    if (!ok) {
      if (it.t === 'fill') answer = `Answer: ${it.opts[it.a]}`;
      if (it.t === 'bug') answer = `Line ${it.a + 1} should be: ${it.fix.trim()}`;
      if (it.t === 'order') answer = 'The right order is shown above.';
      if (it.t === 'out') answer = 'The green answer is what it really prints.';
    } else if (it.t === 'bug') answer = `Fixed: ${it.fix.trim()}`;
    const output = it.t === 'out' ? null : it.out; // for these the green option already shows it
    const outRows = output ? output.split('\n') : [];
    const whyRows = this.wrapped(it.why, 0, 0, 300, { size: 13, draw: false });
    const ansRows = answer ? this.wrapped(answer, 0, 0, 300, { size: 13, weight: 800, draw: false }) : 0;
    const h = 52 + whyRows * 17 + ansRows * 17 + (outRows.length ? outRows.length * 18 + 34 : 0) + 76;
    const y0 = 640 - h;
    this.sheetTop = y0;
    this.panel(8, y0, 344, h + 30, 20, ok ? '#103826' : '#3e1222', ok ? '#7af0b0' : '#ff8a9a');
    this.drawSnake(ctx, 36, y0 + 28, ok);
    this.text(ok ? (this.again ? 'Got it this time!' : 'Correct!') : 'Not quite…', 60, y0 + 28, { size: 18, align: 'left', color: ok ? '#9af7c8' : '#ffb0bc' });
    let y = y0 + 56;
    if (answer) {
      y += 17 * this.wrapped(answer, 26, y, 300, { size: 13, weight: 800, color: '#ffffff' });
    }
    y += 17 * this.wrapped(it.why, 26, y, 300, { size: 13, color: 'rgba(255,255,255,0.85)' }) + 4;
    if (outRows.length) {
      this.text('Output', 26, y + 4, { size: 10, align: 'left', color: 'rgba(255,255,255,0.5)' });
      const top = y + 14;
      this.panel(20, top, 320, outRows.length * 18 + 14, 10, '#0a0c16');
      ctx.font = `600 13px ${MONO}`;
      ctx.fillStyle = '#e8ecf4';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      outRows.forEach((r, i) => ctx.fillText(r, 32, top + 16 + i * 18));
    }
  }

  // the mascot: a small friendly snake, happy or a bit worried
  drawSnake(ctx, x, y, happy) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#4ac87a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.quadraticCurveTo(-4, 16, 2, 8);
    ctx.stroke();
    this.circle(4, -2, 11, '#5ad88a');
    this.circle(0, -4, 3.2, '#ffffff');
    this.circle(9, -4, 3.2, '#ffffff');
    this.circle(0.6, -3.6, 1.6, '#14202a');
    this.circle(9.6, -3.6, 1.6, '#14202a');
    ctx.strokeStyle = '#14402a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (happy) ctx.arc(4.5, 1.5, 4, 0.2, Math.PI - 0.2);
    else {
      ctx.moveTo(1, 5);
      ctx.quadraticCurveTo(4.5, 2.5, 8, 5);
    }
    ctx.stroke();
    ctx.restore();
  }
}
