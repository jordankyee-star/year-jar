// Year Jar: the daily spark. Everyone in every jar gets the same one each day.
import { addDays, dayOfYear, daysInYear, mulberry, pad, weekday } from './logic.js';

export const GENERAL = [
  // senses and small joys
  "What's the best thing you ate today?",
  "What's the best thing you drank today?",
  'Show us the view from where you are right now.',
  'What did today smell like?',
  "What song is stuck in your head?",
  "What's the softest thing near you?",
  "Show us something that's your favorite color.",
  'What made you smile without trying today?',
  "What's the coziest spot you sat in today?",
  'Show us your sky right now.',
  "What's something tasty you'd eat again tomorrow?",
  'What can you hear right now?',
  'Show us a bit of light you liked today.',
  'A shadow, a reflection or a sunbeam you noticed.',
  "What's your snack of the day?",
  "What's in your cup right now?",
  'Show us a texture you like: fuzzy, rough, shiny, anything.',
  'Something that looked better than it had any right to.',
  'Show us your favorite plate, bowl or mug.',
  'Something you saw that made you go "huh."',
  // people
  'Who made you laugh today?',
  "Who did you talk to that you didn't expect to?",
  'Who are you grateful for today, and why?',
  'Who would you have hung out with today if you could?',
  "What's the best conversation you had today?",
  'A text that made you smile today.',
  'Someone who helped you out today.',
  'Who did you miss today?',
  'Something someone said that stuck with you.',
  'Who made your day a little better?',
  'Show us who (or what) you spent the most time with today.',
  'A compliment you gave or got today.',
  "Who in the crew would love what you're doing right now?",
  'What would the crew be doing if we were all together right now?',
  'Something that reminded you of someone in the crew.',
  'An inside joke you thought of today.',
  "What's something you want to show the crew?",
  'A place you want to take the crew someday.',
  'Who taught you something today?',
  'A stranger, a funny sign, anything human that made your day.',
  // doing
  'What did you do for the first time today?',
  'What did you make today?',
  'What did you fix, clean or finish today?',
  'Where did you go today?',
  'What did you spend way too long doing today?',
  'What did you do on your break?',
  'Your commute, in one photo.',
  'What are you doing right this second?',
  'What did you cook (or order) tonight?',
  'Show us your hands doing something.',
  'What did you work on today?',
  'What took a little courage today?',
  'What did you do today that future-you will thank you for?',
  'Show us your workspace right now.',
  'What\'s the most "you" thing you did today?',
  'What did you do just for fun today?',
  'Something you started today.',
  'Something you practiced today.',
  'What did you buy today, if anything?',
  "What did you try that you'd never tried before?",
  // things
  "What's on your desk, table or lap right now?",
  'Show us your shoes today.',
  "What are you wearing that you love?",
  "What's in your bag right now?",
  'Something old you still love.',
  "Something new in your life lately.",
  'Something with a story behind it.',
  'Your favorite thing in your room.',
  "Something you'd grab first if you had to leave in a hurry.",
  'Show us the last thing you bought.',
  "Something you've had for more than ten years.",
  'Your phone background, and why.',
  'Something handmade, by you or someone else.',
  'Your go-to comfort item.',
  'Something that makes you smile every time you see it.',
  "A book, show, game or song you're into right now.",
  'Something on your fridge.',
  'Your keychain, your wallet or your pockets.',
  "Something you've been meaning to throw out.",
  'A gift you got that you actually love.',
  // places
  'Your favorite corner of where you live.',
  'A place that feels like yours.',
  'Show us a door, a window or a staircase you like.',
  "Look up: what's above you right now?",
  "Look down: what's under your feet?",
  'The view out of the nearest window.',
  "Somewhere you go that nobody in the crew has seen.",
  "A spot in your town you'd show a visitor.",
  "Where you'd rather be right now.",
  'The messiest spot near you.',
  'The tidiest spot near you.',
  'Somewhere you walked past today.',
  'Show us your street.',
  'The best seat in your house.',
  "A place that's changed since you were little.",
  'Where do you go to think?',
  "A spot you'd like to go back to.",
  'A place you saw for the first time today.',
  'Your favorite place to eat around here.',
  'Something growing near you.',
  // feelings and looking back
  'One word for today?',
  'What made today different from yesterday?',
  "What's something you're proud of today, even if it's tiny?",
  'A tiny win from today.',
  'What went better than you expected?',
  "What's something you're looking forward to?",
  "What's on your mind tonight?",
  'When did you feel most like yourself today?',
  'What made you feel calm today?',
  'What made you feel at home today?',
  "What's something you're letting go of?",
  'A worry that turned out fine.',
  'What would make tomorrow great?',
  "What's something you'd tell yesterday-you?",
  'What did you learn today?',
  "What's something you're curious about lately?",
  "What's something you want more of this year?",
  "What's something you want less of this year?",
  "What's your energy level, in one photo?",
  'What surprised you today?',
  "What's the best part about right now?",
  'What did today teach you about yourself?',
  'What do you want to remember about this age?',
  'Something you changed your mind about.',
  "A goal you're chipping away at.",
  'What made you feel like a kid today?',
  'What are you thankful for tonight?',
  "What's a small thing you'd like to get better at?",
  "What's been making you happy lately?",
  'What would you do with an extra hour today?',
  // photo challenges
  'Something round.',
  'Something tiny.',
  'Something huge.',
  'Something that comes in a pair.',
  "Something that's older than you.",
  'Find a heart shape somewhere.',
  'Something striped or spotted.',
  'A photo with no people in it that still says "you."',
  'The most random thing you saw today.',
  'The most beautiful thing you saw today.',
  'Something that made you stop and look.',
  "Something you'd usually walk right past.",
  "Something you'll probably never see again.",
  'A sign, poster or note you spotted.',
  'Something with exactly three colors.',
  'Something that moves.',
  'Something perfectly still.',
  'Your shadow.',
  'A reflection of you, somewhere unexpected.',
  'Something that looks like a face.',
  'Something that sparkles.',
  "Something you'd only find in your town.",
  'A pattern you noticed.',
  "Something that's been there longer than you.",
  "Something that's brand new.",
  'Something upside down.',
  'A photo from the lowest angle you can manage.',
  'A photo from the highest spot you can reach.',
  'Something that made you laugh out loud.',
  'Something that belongs in a museum (of your life).',
  // fun
  'If today had a title, what would it be?',
  'If today were a movie, what genre was it?',
  "If today had a soundtrack, what's track one?",
  'Rate today out of 10, and show us why.',
  'Who had main-character energy today?',
  'Describe today in three emojis.',
  'If you could replay one minute of today, which one?',
  'If you could teleport for one hour today, where would you go?',
  "What would you put in a time capsule from today?",
  "What's the plot twist of your week so far?",
  'What would your pet (or plant) say about your day?',
  "What's the weather like in your head today?",
  "What's the headline of your day?",
  'What did today taste like?',
  'If today were a color, which one?',
  'What from today gets a gold star?',
  'What from today deserves a standing ovation?',
  'Show us something that felt like a cheat code today.',
  // food
  "What's for breakfast?",
  'Your lunch, honestly.',
  'Something sweet you had today.',
  'Something you cooked from scratch.',
  'Your favorite thing in the fridge right now.',
  "A snack you'd defend to the end.",
  'A meal that felt like a hug.',
  'Something you ate with someone else.',
  "A drink you'd recommend.",
  "Something you've never eaten before.",
  // body and rest
  'How did you move today?',
  'Show us where you got some fresh air today.',
  'What did you do to look after yourself today?',
  'How did you rest today?',
  'A walk, a stretch or a dance: show us.',
  'What helped you feel better today?',
  'What gave you energy today?',
  'What drained you today, and what filled you back up?',
  "Where's your happy place today?",
  "What's something you did slowly today?",
  // the year so far
  "What's different about you since the year started?",
  "What's something you did this year you're glad about?",
  'What are you looking forward to this month?',
  "A moment from this week you don't want to forget.",
  "What's something you'll be glad you wrote down?",
  'What does a normal day look like for you right now?',
  "What's a routine you love right now?",
  'What will you be doing this time next week?',
  "What's something you want to finish before this month ends?",
  'What did a day like this look like a year ago?',
  // make something
  'Draw something (badly) and show us.',
  'Write a one-line poem about today.',
  'Take an artsy photo of something boring.',
  "Make a tiny still life out of what's near you.",
  "Show us today's outfit like it's a magazine shoot.",
  'Write a six-word story about today.',
  'Arrange something into a pattern and show us.',
  'Recreate an old photo of yourself.',
  'Take a photo through something: glass, a fence, a leaf.',
  'Make a face that sums up today.',
  // random
  "What's on your to-do list that's been there forever?",
  "Show us the last screenshot you took (if it's safe!).",
  "What's your current obsession?",
  "What's the funniest thing you heard today?",
  "What's your hot take of the day?",
  "What's something you're weirdly good at?",
  "Something you'd never post anywhere else.",
  "What's your most-used app this week, and why?",
  "What's something you're hyped about?",
  'Something you want to learn this year.',
  'What would you do if you had tomorrow off?',
  "What's a tradition you love?",
  'What\'s the last thing that made you say "wow"?',
  "What's something you're saving up for?",
  "What's a habit you're building?",
  "What's something you can't stop thinking about?",
  'Show us your favorite thing about your home.',
  "What's the best advice you got recently?",
  'What would make this week legendary?',
  "What's something you secretly love?",
  "What's something that always cheers you up?",
  "What are you reading, watching or playing right now?",
  "What's a song you'd add to the crew's playlist today?",
  "What's something you'd like to say thank you for?",
  'What do you want to do this weekend?',
  "What's a question you'd like the crew to answer?",
  "What's one thing you'd change about today?",
  "What's something you're good at that nobody knows?",
  'What made today worth it?',
  'Show us something that made you feel lucky.',
  // outside
  'A tree, a flower or a weed you like.',
  'Show us the moon, the stars or the streetlights tonight.',
  'An animal you saw today.',
  'Show us some water: rain, river, puddle or glass.',
  'What\'s the weather doing, and how do you feel about it?',
  'Show us the outside, even if it\'s just your doorstep.',
  'A sunrise, a sunset or the middle of the day.',
  'A leaf, a rock or a feather you found.',
  "Something that's blooming, falling or sprouting.",
  'What season does today feel like?',
  // kindness
  'Something kind you did today.',
  'Something kind someone did for you.',
  "Something you take for granted that you shouldn't.",
  'A small luxury you enjoyed today.',
  "Something that's easier now than it used to be.",
  "Something you're glad you didn't skip.",
  "Someone you'd like to thank, and why.",
  'A moment you felt really lucky.',
  "Something you're proud of someone else for.",
  'What made you feel supported today?',
  // memory
  'Something that reminded you of being a kid.',
  'A smell that took you back in time.',
  'A song that takes you somewhere.',
  'Something you used to love that you still do.',
  'A memory today brought back.',
  'An old photo on your phone that you love.',
  'Something from your childhood you still have.',
  'A place that holds a good memory.',
  'Something you used to be scared of.',
  'Something you used to think was cool.',
  // plans and dreams
  "What's next on your bucket list?",
  'Somewhere you want to go this year.',
  'Something you want to try before the year ends.',
  "A small thing you'll do tomorrow.",
  'What would your perfect day look like?',
  "Something you're planning with the crew.",
  "A skill you'd learn if you had the time.",
  'Something you want to make this year.',
  "What's something you'd love to get good at?",
  "What's a small adventure you could have this week?",
  // and a few more
  'Show us your favorite part of your routine.',
  'What did you do today that you love doing?',
  "What did you notice today that you'd never noticed before?",
  'What was the best five minutes of your day?',
  'Show us your cozy setup for tonight.',
  'What made you pause today?',
  'Your mood, as a photo of an object.',
  "What's one thing you want to remember from today?",
  'Show us the most normal moment of your day.',
  "What's the story behind today's photo?",
];

export const WEEKLY = [
  'What was the highlight of your week?',
  'The week in one photo.',
  'Who made your week?',
  'Best thing you ate this week?',
  'Funniest moment of the week?',
  'What did this week teach you?',
  'What are you carrying into next week?',
  'Rate your week out of 10, and show us why.',
  'The most "you" thing you did this week.',
  'Song of the week?',
  'What are you leaving behind with this week?',
  'One thing you want to do next week.',
  'Where did you spend most of this week?',
  'What surprised you this week?',
  'A small win from this week.',
  'What do you want to remember about this week come December?',
  "What did you do this week that you'd do again?",
  'What was the hardest part of this week?',
  "Who did you see this week that you hadn't in a while?",
  "What's the best thing you saw this week?",
  'What did you finish this week?',
  'What did you start this week?',
  'How did you rest this week?',
  'A conversation from this week that stuck with you.',
  'What made this week different from last week?',
  'What were the best five minutes of this week?',
  'What would you redo from this week?',
  'What did you buy, make or find this week?',
  "What's your Sunday looking like?",
  "What's the plan for the week ahead?",
  "A photo from this week you haven't shown anyone.",
  'Who do you want to thank for this week?',
  'What did you discover this week?',
  "What's one thing you did for yourself this week?",
  'Best laugh of the week?',
  'What did this week smell, sound or taste like?',
  "The week's best view.",
  "What would this week's headline be?",
  "What's something you're proud of from this week?",
  'What did you learn about someone this week?',
  "What's on repeat this week: a song, a show, a snack?",
  'What did you do outside this week?',
  "What's your Sunday ritual?",
  'What would make next week a great one?',
  'What was the most normal-but-nice moment of the week?',
  'What did you look forward to all week?',
  "What's something you finally did this week?",
  'The vibe of this week, in a photo.',
  'What did you say yes to this week?',
  'What did you say no to this week?',
  'Who gets your person-of-the-week award?',
  'If this week were a chapter, what would it be called?',
];

const FIXED = {
  '01-01': "First moment of the year! Where are you, and who's with you?",
  '02-14': "Valentine's Day: show us something (or someone) you love.",
  '03-17': "St. Patrick's Day: find something green.",
  '03-20': 'First day of spring: find something waking up.',
  '04-01': "April Fools' Day: did you prank anyone, or get got?",
  '04-22': 'Earth Day: show us a bit of nature near you.',
  '06-21': 'Longest day of the year: what are you doing with all that light?',
  '07-04': 'Fourth of July: how are you spending it?',
  '09-22': "First day of fall: show us a sign the season's turning.",
  '10-31': 'Halloween: costumes, candy or chaos?',
  '12-21': "Longest night of the year: what's keeping you cozy?",
  '12-24': "Christmas Eve: what's the scene tonight?",
  '12-25': 'Christmas Day: the best moment of today.',
  '12-31': "Last day of the year: one moment you'll carry into the next.",
};

// nth weekday (0 = Sunday) of a month; month is 0-based
function nthWeekday(y, m, wd, n) {
  const first = new Date(y, m, 1, 12).getDay();
  return `${y}-${pad(m + 1)}-${pad(1 + ((wd - first + 7) % 7) + (n - 1) * 7)}`;
}

export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${pad(month)}-${pad(day)}`;
}

const specialCache = new Map();
function specials(y) {
  if (specialCache.has(y)) return specialCache.get(y);
  const map = new Map(Object.entries(FIXED).map(([md, p]) => [`${y}-${md}`, p]));
  map.set(nthWeekday(y, 4, 0, 2), "Mother's Day: show us someone who's looked out for you.");
  map.set(nthWeekday(y, 5, 0, 3), "Father's Day: someone who taught you something that stuck.");
  map.set(nthWeekday(y, 10, 4, 4), "Thanksgiving: what's on your plate, and what are you thankful for?");
  map.set(easter(y), 'Easter Sunday: what are you up to today?');
  const total = daysInYear(y);
  const at = n => addDays(`${y}-01-01`, n - 1);
  map.set(at(100), "Day 100 of the year! What's different about you since January 1?");
  map.set(at(Math.ceil(total / 2)), "Halfway through the year! What's been the best part so far?");
  map.set(at(200), "Day 200: what's a moment from this year you keep coming back to?");
  map.set(at(300), `Day 300: what do you want the last ${total - 300} days to feel like?`);
  specialCache.set(y, map);
  return map;
}

const orderCache = new Map();
function generalOrder(y) {
  if (orderCache.has(y)) return orderCache.get(y);
  const rand = mulberry(y * 7919);
  const idx = GENERAL.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  // Index of each day of the year among the "ordinary" days.
  const sp = specials(y);
  const slot = new Map();
  let k = 0;
  let d = `${y}-01-01`;
  for (let n = 0; n < daysInYear(y); n++) {
    if (!sp.has(d) && weekday(d) !== 0) slot.set(d, k++);
    d = addDays(d, 1);
  }
  const out = { idx, slot };
  orderCache.set(y, out);
  return out;
}

export function promptFor(day) {
  const y = +day.slice(0, 4);
  const sp = specials(y);
  if (sp.has(day)) return sp.get(day);
  if (weekday(day) === 0) {
    const week = Math.floor((dayOfYear(day) - 1) / 7);
    return WEEKLY[(week + y) % WEEKLY.length];
  }
  const { idx, slot } = generalOrder(y);
  return GENERAL[idx[slot.get(day) % GENERAL.length]];
}

export const PREDICTIONS = [
  'One word for how this year will go.',
  "Something you'll do this year that you've never done before.",
  'Who in the crew will have the biggest year, and why?',
  "A place you'll go this year.",
  "A habit you'll actually keep.",
  "The crew's song of the year will be...",
  'Something that will make us all laugh this year.',
  "Where will you be at midnight on New Year's Eve?",
  'A bold prediction about someone in the crew.',
  "What will you be proud of by December?",
];

export const NOTE_STARTERS = [
  'Dear crew, right now my life looks like...',
  'Things I hope we do together this year:',
  "Dear future me, don't forget...",
  'What I think will change by December:',
];
