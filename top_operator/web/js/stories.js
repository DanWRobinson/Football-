// The lighter side of the job. Everyone who speaks here is invented, and no real player or manager is ever the joke.
import { clamp, chance, norm, pick } from './rng.js';
import { nice, wage, wageFor, surname } from './values.js';
import { club, bill, boss } from './market.js';
import { posOf } from './sim.js';
import { OWNERS, newOwner, makePlayer } from './world.js';
import { person, anyone } from './names.js';
import { tale, then, cash, his } from './kit.js';

const phys = x => g => { g.me.phys = clamp(g.me.phys * x, 0.3, 2.2); }, lift = x => g => { g.me.boost += x; };
const next = (t, n = 1, p = 1) => g => { if (chance(g, p)) then(g, t, n); };
const reports = n => g => { g.me.rep_ = Math.max(0, g.me.rep_ + n); };
const one = r => g => ({ n: anyone(g), r });
const recent = g => (g.report && g.report.n > 3 ? g.report.pts / g.report.n : 1.35);
const cap = (w, t = 'You can’t fit his wages under the cap.') => (g, d) => (bill(g) + d[w] > g.me.cap * 1.1 ? t : '');
const signs = (f, k) => Object.assign((g, d, won = true) => { if (!won) return; const p = makePlayer(g, { c: club(g).id, ...f(g, d) }); p.real = 0; p.new = g.year; p.nat = d.nat || p.nat; if (d[k]) p.w = d[k]; g.me.in.push([p.i, p.n, 0]); }, { bar: k ? cap(k) : undefined });

export const STORIES = {
  // ---- the ground ----
  mole: tale('oct feb mar', 'grd', 'There’s a mole in the centre circle', '“One mole. Eleven hills. I’ve tried asking it nicely. The trouble is it’s become popular. Somebody’s given it a scarf.”', [
    ['Move it humanely, for {£1}', 'Costs a little. Upsets nobody much.', 'It’s driven to a meadow by two stewards. One of them cries.', { cash: -1, fans: 1 }],
    ['Let the fans name it', 'Good fun. The pitch will suffer.', 'It’s called Digger. The pitch looks like a map of the moon.', { fans: 6, rel: -4 }, next('mole2')],
    ['Say it’s a drainage problem', 'Holds until somebody sees it.', [0.5, 'Nobody asks again.', { conf: 1 }, 'It surfaces during a live broadcast, next to the drainage expert.', { fans: -2, conf: -3 }]]]),
  mole2: tale('', 'comm', 'Digger is outselling the away shirt', '“Soft toys, mugs, a children’s book. I’ve run out of toys. Somebody who works in television rang this morning, and she’d done her research. On moles.”', [
    ['Order more toys', 'Steady money: {£7}.', 'Sold out by Saturday.', { cash: 7, fans: 3 }],
    ['Sell the television rights', '{£12}. The owner may feel upstaged.', 'Eight episodes. The owner appears in none of them.', { cash: 12, conf: -6 }],
    ['Give the profits to the hospice', 'No money. Everyone will think well of you.', 'The cheque is presented by a man dressed as a mole.', { fans: 10, conf: -1 }]]),
  snow: tale('jan feb', 'grd', 'The pitch is under eight inches of snow', '“I’ve got two shovels and a cousin. If you want this game on, I need two hundred people by nine o’clock.”', [
    ['Ask the fans to come and dig', 'They’d do almost anything for this club.', 'Twice as many turn up as you asked for. One brings a snowman.', { fans: 8, cash: -1 }],
    ['Hire a firm, for {£5}', 'It’ll get done.', 'Cleared by noon. It snows again at one.', { cash: -5, mood: 2 }],
    ['Call it off', 'A rest for the players. A midweek game nobody wants, later.', 'The players get a Saturday off. The finance director counts the refunds.', { mood: 5, cash: -6, conf: -3 }]]),
  lights: tale('oct nov feb', 'safe', 'The floodlights keep going out', '“It’s a fuse box from before the war. I don’t know which war. I can patch it, or we can replace the lot.”', [
    ['Replace it all, for {£9}', 'Done properly.', 'It’s so bright that the neighbours’ hens start laying at midnight.', { cash: -9, conf: 3 }],
    ['Patch it, for {£2}', 'Cheaper. It might hold.', 'There’s a lot of tape involved. Nobody’s to touch it.', { cash: -2 }, next('lights2', 1, 0.5)],
    ['Blame the council', 'It’s worked before.', [0.4, 'The council sends someone, who fixes it out of embarrassment.', { fans: 2, conf: 2 }, 'The council sends a bill for the phone call.', { cash: -3, conf: -3 }]]]),
  lights2: tale('', 'safe', 'The lights went out during the game', '“Twenty minutes in the dark. Everyone held their phones up and sang. It was quite moving. The league didn’t think so.”', [
    ['Pay the fine and fix it: {£11}', 'Overdue.', 'New lights by the weekend. People say they miss the dark.', { cash: -11, conf: -1 }],
    ['Sell “I Was There In The Dark” T-shirts', 'Cheeky. The fine still has to be paid.', 'They outsell the home shirt. The league isn’t amused.', { cash: -4, fans: 7, conf: -4 }],
    ['Appeal', 'They have photographs. Dark ones.', [0.35, 'The photographs show nothing at all. You win.', { conf: 5 }, 'They add a bit to the fine for wasting their afternoon.', { cash: -14, conf: -3 }]]]),
  seagull: tale('jul aug mar', 'grd', 'The seagulls have moved in', '“They’ve worked out what time the pies come out. We’ve lost nine already. Pies, I mean.”', [
    ['Hire a hawk, for {£2}', 'It’ll need a handler, and a perch.', 'The hawk has its own page and more followers than you.', { cash: -2, fans: 4 }],
    ['Sell pies with lids', 'Think like a seagull.', 'A lid. All this time, a lid.', { fans: 2, cash: 1 }],
    ['Put up a plastic owl', 'Cheap.', [0.4, 'It works. Nobody knows why.', { conf: 2 }, 'A seagull is photographed sitting on the owl.', { fans: 2, conf: -2 }]]]),
  ghost: tale('oct nov', 'safe', 'The night watchman says the east stand is haunted', '“Footsteps. Cold spots. Somebody singing a song we stopped singing in 1974. He’d like to be moved to the car park.”', [
    ['Run ghost tours', 'Somebody will pay for that.', 'Booked up for months. The ghost is very punctual.', { cash: 5, fans: 1, conf: -2 }],
    ['Move him to the car park', 'Kind.', 'The car park’s now haunted.', { mood: 1 }],
    ['Spend a night there yourself', 'You’re not frightened.', [0.6, 'It’s the pipes. You sleep rather well.', { conf: 2 }, 'It’s not the pipes.', { fans: 4, conf: -1 }]]]),
  stand: tale('jul mar', 'fin', 'Four hundred more seats', '“There’s room behind the goal if we move the smokers. It’s {£14} now, and we’d make it back, and more, next season.”', [
    ['Build it', 'Less to spend now, {£20} more next summer.', 'Work starts on Monday with a very small digger.', { cash: -14, fans: 3 }, g => { g.me.extra = (g.me.extra || 0) + cash(g, 20); next('roman', 1, 0.6)(g); }],
    ['Put a bar there instead, for {£4}', 'Smaller, quicker money.', 'It pays for itself faster than anyone you’ve signed.', { cash: -4, fans: 1 }, g => { g.me.extra = (g.me.extra || 0) + cash(g, 6); }],
    ['Leave the smokers alone', 'They’ve been there longer than you.', 'They send up a signal of thanks.', { fans: 2 }]]),
  roman: tale('', ['{n}', 'Site foreman'], 'We’ve found a Roman', '“He’s under the new stand. Nice helmet. There’s a professor on the way, and we’ve all been asked to put our shovels down.”', [
    ['Stop, and let them dig', 'Costs {£5}. You’ll be in all the papers, for once nicely.', 'He’s a centurion. The fans vote him man of the match.', { cash: -5, fans: 9 }],
    ['Build round him, with a glass floor', 'Costs {£3}.', 'You can see him from row F. He’s better company than row E.', { cash: -3, fans: 6, conf: -1 }],
    ['Cover him up and say nothing', 'Eleven builders know.', [0.3, 'Nobody says a word. He’s waited two thousand years. He can wait.', { conf: 1 }, 'Eleven builders tell the paper.', { fans: -10, conf: -6 }]]], { make: one() }),
  newts: tale('aug nov mar', ['{n}', 'Council planning officer'], 'There are newts at your training ground', '“Great crested ones. Eleven so far, and they’re protected. I’m afraid the new building will have to stop while we count the rest.”', [
    ['Build them a pond, for {£5}', 'Slower and dearer. You’ll be liked for it.', 'The newts move in the same afternoon.', { cash: -5, fans: 2 }, next('newts2', 2)],
    ['Wait for the count', 'Costs nothing but time.', [0.5, 'Eleven was all of them. Work starts again on Monday.', { mood: 1 }, 'There are two hundred and six.', { mood: -2, conf: -3 }]],
    ['Ask the owner to ring someone', 'The owner does know people.', [0.4, 'Work restarts. Nobody mentions how.', { conf: 3 }, 'The call’s in the paper by Friday, with a drawing of a newt.', { conf: -6, fans: -4 }]]], { make: one() }),
  newts2: tale('', ['{n}', 'Council planning officer'], 'Your pond has won an award', '“Best new wetland, small category. We’d like to put up a plaque. You can also have your building back, and we’ve found you a grant.”', [
    ['Spend the grant on the training ground', 'It goes up a level, if it isn’t already the best.', 'New gym, new pitches, same newts.', { mood: 3 }, g => { g.me.dept.tr = Math.min(5, g.me.dept.tr + 1); }],
    ['Put {£9} in the kitty', 'Nobody will check too closely.', 'The road’s now called Newt Lane. The players hate it.', { cash: 9 }],
    ['Open the pond to schools', 'The town will like you for it.', 'Thirty children in wellingtons, every Wednesday.', { fans: 9, cash: 3 }]], { make: one() }),
  trophy: tale('jul oct jan mar', ['{n}', 'Cleaner'], 'I’ve found a trophy', '“It was holding the boiler room door open. It says County Cup, 1931. There’s a mouse living in it. Shall I give it a polish?”', [
    ['Put it in the trophy cabinet', 'It’ll be glad of the company.', 'It’s the best-looking thing in there. The mouse gets a smaller cup.', { fans: 4 }],
    ['Give it back to the county', 'They’ve been looking since 1931.', 'They’re very gracious. They’d like a word about the late fee.', { fans: 1, conf: 1 }],
    ['Auction it', 'It might be worth something.', [0.5, 'Two collectors lose their heads.', { cash: 7, fans: -2 }, 'It’s plate.', { cash: 1, fans: -3 }]]], { make: one() }),

  // ---- match day ----
  mascot: tale('aug oct nov', 'press', 'Your mascot has been sent off', '“He squared up to the other lot’s mascot at half-time. Theirs is a badger. It’s the best photo I’ve ever taken. What do I write?”', [
    ['Suspend him for two games', 'The proper thing to do.', 'He serves it in the stand, in costume, with his arms folded.', { conf: 3, fans: -2 }],
    ['Say he was provoked', 'The fans will love it. The league won’t.', 'The league fines you. The shirts with his face on pay for it.', { fans: 6, conf: -3 }],
    ['Hold auditions for a new one', 'A fresh start, or a mistake.', [0.5, 'The new one can do a backflip. All is forgiven.', { fans: 5, cash: -2 }, 'The new one frightens children. The old one’s back by Saturday.', { fans: -4, cash: -2 }]]]),
  pies: tale('aug nov jan', 'fan', 'You’ve changed the pies', '“New supplier. Less meat, more ideas. A man near me found a chickpea. I’ve sat by him for forty years and I’ve never seen him so quiet.”', [
    ['Bring the old pie back, for {£4}', 'Costs money. Buys peace.', 'The loudest cheer of the day comes from the queue at half-time.', { cash: -4, fans: 7 }],
    ['Sell both', 'Nobody loses.', 'The chickpea one sells out first. No one admits to buying it.', { cash: -1, fans: 2 }],
    ['Tell them it’s healthier', 'It’s true.', 'It’s the word “healthier” that does it.', { fans: -7, cash: 2 }]]),
  coach: tale('oct nov feb mar', 'asst', 'The team coach has broken down', '“We’re on the hard shoulder. Kick-off’s in three hours and the driver’s reading the manual out loud. There’s a supporters’ coach behind us offering lifts.”', [
    ['Get on with the supporters', 'The fans will never forget it. The manager may not either.', 'They sing the whole way. By the second hour so do the players.', { fans: 8, mood: 3, rel: -4 }],
    ['Send taxis, for {£3}', 'Quick and dull.', 'Nineteen taxis. The meter in the last one is still running.', { cash: -3, rel: 2 }],
    ['Ask for a later kick-off', 'The league doesn’t like surprises.', [0.5, 'They give you forty-five minutes. You need forty-four.', { rel: 2 }, 'They say no. Everyone gets changed on the hard shoulder.', { mood: -5, conf: -2 }]]]),
  dog: tale('aug oct mar', 'press', 'A dog stopped play', '“Four minutes. He beat six men and nobody laid a hand on him. Half the town wants you to sign him.”', [
    ['Sign him', 'Ceremonially.', 'Paw print, official photo, the lot. He eats the pen.', { fans: 6, conf: -2 }],
    ['Show the clip in training', 'Somebody might learn something.', '“Look at his first touch,” says the assistant.', { mood: 4 }],
    ['Send his family a bill for the pitch', 'Somebody should pay.', 'You’re now the person who invoiced a dog.', { fans: -7, cash: 1 }]]),
  announcer: tale('aug feb mar', 'comm', 'The stadium announcer has gone rogue', '“He’s started giving opinions. On Saturday he read out an away substitution and added ‘about time too’.”', [
    ['Let him carry on', 'He’s popular.', 'He reviews the pies at half-time. It’s devastating.', { fans: 6, conf: -3 }],
    ['Give him a script', 'Some will miss the old him.', 'He reads it like a ransom note.', { fans: -2, conf: 3 }],
    ['Give a fan the job for a day', 'A competition.', [0.6, 'A nine-year-old wins. She’s better at it than he is.', { fans: 7 }, 'A rival fan wins. It takes until half-time to notice.', { fans: -2, conf: -3 }]]]),
  penalty: tale('nov jan feb mar', 'press', 'Everyone’s still talking about that penalty', '“It wasn’t one. Even their bench laughed. I’ve got space for two hundred words, if you’d like to be furious.”', [
    ['Be furious', 'The dressing room will love it. The league will fine you.', 'Two hundred words, four of them printable.', { mood: 4, fans: 5, cash: -4, conf: -2 }],
    ['Say referees have a hard job', 'True, and no fun at all.', 'The referee sends you a card.', { conf: 4, fans: -3 }],
    ['Send the league eleven video clips', 'Thorough.', [0.5, 'They admit it was a mistake. You frame the letter.', { fans: 4, conf: 2 }, 'They point out that in clip nine you should have conceded another.', { conf: -3 }]]]),
  monday: tale('oct nov feb', 'comm', 'Television wants to move your home game', '“Monday night. It’s {£8} for us. The fans aren’t thrilled. They’ve got work on Tuesday, and so have the other lot, two hundred miles away.”', [
    ['Take the money', 'They won’t forget it.', 'There’s a banner. It’s mostly about Mondays.', { cash: 8, fans: -7 }],
    ['Take it, and cut prices for the night', 'Less money, fewer banners.', 'The cheap seats go in an hour.', { cash: 3, fans: 1 }],
    ['Keep it on Saturday', 'The fans will cheer. The finance director won’t.', 'Three o’clock, as it was in the beginning.', { fans: 7, conf: -4 }]]),
  stewards: tale('aug nov feb mar', 'safe', 'The stewards want more money', '“They stand in the rain with their backs to the football. They’d like paying a bit more for it. Their spokesman’s my brother-in-law, I should say.”', [
    ['Pay them: {£6}', 'Fair enough, most people would say.', 'They still can’t see the football, but they’re warmer about it.', { cash: -6, fans: 5 }],
    ['Offer half, and a new coat', 'It might do.', [0.6, 'They like the coat.', { cash: -3, fans: 1 }, 'On Saturday they let everyone in for nothing.', { cash: -7, fans: 3, conf: -3 }]],
    ['Use an agency', 'Cheaper this month.', 'The new ones don’t know where anything is, including the pitch.', { fans: -5, cash: 1 }]]),
  women: tale('aug nov mar', 'wom', 'We’d like to play at the main ground', '“We’re top of the league and we play behind a leisure centre. One game, on the proper pitch. I’ll make sure people come.”', [
    ['Give them a Sunday, free entry', 'Costs {£4} to open the ground.', 'The biggest crowd they’ve ever had. The autograph queue goes round the corner.', { fans: 9, cash: -4, conf: 1 }],
    ['Play it straight after the men’s game', 'Two games, one ticket.', 'Most people stay. A good few come back for the next one.', { fans: 5, cash: -2 }],
    ['Say the pitch can’t take it', 'True or not, it’ll sound like an excuse.', '“Funny how it could take the monster trucks.”', { fans: -9, rel: 3 }]]),

  // ---- the fans and the town ----
  statue: tale('oct nov mar', 'fan', 'The statue doesn’t look like him', '“Three years of raffles paid for that. He scored two hundred goals for this club. It looks like a man who’s lost his keys. The unveiling’s on Saturday.”', [
    ['Unveil it with a straight face', 'It’s the thought that counts.', 'A silence, then someone shouts “Who’s that?” It’s a landmark within a week.', { fans: 5, conf: -2 }],
    ['Pay {£4} to have the face redone', 'Kind. It’ll delay things.', 'The second face is somebody else entirely, but a nicer somebody.', { cash: -4, fans: 4 }],
    ['Put it round the back, by the bins', 'They’ll notice.', 'They notice.', { fans: -7, conf: 2 }]]),
  podcast: tale('oct feb mar', ['{n}', 'Fan podcaster'], 'An hour on the fans’ podcast', '“It’s in my garage. There’s a heater. We’ve got a lot of listeners, and most of them have a question about the midfield.”', [
    ['Go on, and answer everything', 'Good, if it goes well.', [0.6, 'You stay two hours and leave with a jar of chutney.', { fans: 9 }, 'You say “project” eleven times. Somebody’s counted.', { fans: -5 }]],
    ['Send the data department', 'They’ll explain it properly.', 'Forty minutes on expected goals. The heater gives up first.', { fans: 1 }],
    ['Turn it down politely', 'They’ll read your reply out.', 'They read it out in a silly voice.', { fans: -4 }]], { make: one() }),
  tattoo: tale('mar', 'fan', 'He’s already had the tattoo done', '“It says WE DID IT, with the year. On his calf. He says he’s never been surer of anything, and I’ve known him since his second divorce.”', [
    ['Invite him to the last home game', 'No harm in it.', 'He rolls his trouser leg up for the cameras.', { fans: 4, conf: -1 }],
    ['Offer to pay for the removal', 'Just in case.', 'He’s insulted. He has the other calf done.', { fans: 1, conf: -1 }],
    ['Show the players a photo', 'Motivation, of a kind.', [0.6, 'It’s on the dressing room wall by lunch.', { mood: 6 }, 'It goes very quiet in there.', { mood: -5 }]]], { if: g => posOf(g, club(g).id) <= 8, w: 2 }),
  baby: tale('oct jan mar', ['{n}', 'Season-ticket holder'], 'They’ve named the baby after the whole team', '“All eleven, and the subs. The registrar asked us twice. We wondered whether somebody from the club might come to the christening.”', [
    ['Go to the christening', 'It’s on a Sunday.', 'The vicar needs two breaths and a drink of water.', { fans: 5 }],
    ['Send a tiny signed shirt', 'A nice touch.', 'It reaches past the baby’s feet.', { fans: 3 }],
    ['Suggest a shorter name', 'Somebody had to.', 'They thank you for your interest.', { fans: -3, conf: 1 }]], { make: one(), w: 0.8 }),
  charity: tale('jul mar', 'fan', 'We’re a striker short for the charity match', '“Sunday, for the air ambulance. The one we had has done his back. You’ve got feet. Say yes.”', [
    ['Play', 'You haven’t run since school.', [0.5, 'You score, off your face. Somebody’s set the clip to music.', { fans: 9, mood: 3 }, 'You tear something after forty seconds. The physio can’t stop laughing.', { fans: 6, conf: -3 }]],
    ['Referee it', 'Nobody likes the referee.', 'You give the wrong penalty and get the right cheer.', { fans: 4 }],
    ['Send {£3} and your apologies', 'They’d rather have had you.', 'It’s very generous. Nobody sings about it.', { cash: -3, fans: 3 }]]),
  foodbank: tale('nov jan', 'asst', 'The food bank has asked for help', '“They’d like some players for a morning. It clashes with a double session. I said I’d ask.”', [
    ['Send the first team', 'The session moves. The manager won’t thank you.', 'Somebody’s gran beats the back four at dominoes.', { fans: 6, mood: 3, rel: -4 }],
    ['Send the under-18s, and {£3}', 'Everybody gets something.', 'The kids are brilliant. One’s asked if he can come back on his day off.', { fans: 4, cash: -3 }],
    ['Send signed shirts', 'Easy.', 'They’d asked for tins.', { fans: -3 }]]),
  lottery: tale('aug oct jan', ['{n}', 'Lottery winner'], 'I’ve come into some money', '“Same numbers since the cup run. I’d like to give the club {£14}. I’d also like to choose the goal music.”', [
    ['Take it, goal music and all', 'How bad could it be?', 'It’s a brass band doing disco. It’s unbearable. It’s perfect.', { cash: 14, conf: -4 }],
    ['Take half, and name a bench after them', 'No strings.', 'The plaque says “Sit here. You might be next.”', { cash: 7, fans: 1 }],
    ['Tell them to look after their family', 'The fans will hear that you said no.', 'They cry, then you do. The finance director does as well.', { fans: 9, conf: -3 }]], { make: one(), w: 0.7 }),
  shirtprice: tale('jul aug', 'fan', 'The shirt costs how much?', '“A child’s one. With a name on the back it’s more than my first car. I know that because I’ve still got the receipt.”', [
    ['Cut the price', 'Less money, happier families.', 'Queues round the block. The printer runs out of the letter E.', { cash: -6, fans: 8 }],
    ['Free name and number for children', 'A fair halfway.', 'Most of them ask for their own name. Good for them.', { cash: -2, fans: 4 }],
    ['Say it’s what everyone charges', 'It is.', 'They do the sums out loud, at you.', { fans: -6, cash: 2 }]]),
  actor: tale('aug oct jan', 'comm', 'A famous fan', '“You know the detective off the television, the one with the coat? He’s told a chat show he’s supported us since he was six. He couldn’t name a player.”', [
    ['Invite him to a home game', 'Good publicity, of a sort.', 'He cheers for the wrong side for ten minutes, very movingly.', { cash: 4, fans: 1 }],
    ['Ask him to read out the team sheet', 'The dressing room would enjoy it.', 'He does it in the voice. Grown men get goosebumps.', { mood: 5, cash: -1 }],
    ['Set him a quiz', 'Somebody ought to.', [0.5, 'Nine out of ten. You apologise, and sell him a box.', { cash: 7 }, 'He gets one. It was a guess. It’s on the internet.', { fans: 4, conf: -3 }]]]),

  // ---- the owner ----
  badge: tale('aug oct jan', 'own', 'The owner has had the badge looked at', '“It’s cluttered. The agency suggests one letter, in a circle. It took them five months, and you don’t want to know what it cost.”', [
    ['Call it striking', 'Keeps the owner happy for now.', 'It’s announced on Thursday. The phones start on Thursday.', { conf: 8, fans: -9 }, next('badge2')],
    ['Say the old one has earned its place', 'It might work.', [0.55, 'A long look at the wall, then a nod. The circle goes in a drawer.', { fans: 3, conf: -2 }, '“I didn’t ask for a vote.” The circle goes ahead.', { conf: -5, fans: -5 }]],
    ['Let the fans choose', 'They’ll choose the old one.', 'Ninety-four per cent pick the old badge. The owner asks about the other six.', { fans: 8, conf: -7 }]], { if: g => g.me.own !== 2 }),
  badge2: tale('', 'fan', 'They’ve made their own badge', '“The old one, on a flag as wide as the stand. We’d like your permission to bring it in on Saturday. We’ll be bringing it in anyway.”', [
    ['Help them carry it', 'The owner will see you doing it.', 'It takes sixty people, and you.', { fans: 12, conf: -7 }],
    ['Bring the old badge back for cup games', 'A compromise.', 'Both sides say they’ve won.', { fans: 6, conf: -2 }],
    ['Refuse, on fire safety grounds', 'Technically correct.', 'By noon it’s on the hillside opposite.', { fans: -8, conf: 4 }]]),
  anthem: tale('aug jan', 'own', 'New walk-out music', '“I wrote it myself. There’s a key change. I’d like it played before every home game, and I’d like people to stand.”', [
    ['Play it', 'The owner will be thrilled.', 'People do stand. Some of them keep going, to the bar.', { conf: 9, fans: -7 }],
    ['Play it in the lounges', 'A quieter triumph.', 'It’s on in the lounges, the lifts and your dreams.', { conf: 2, fans: -1 }],
    ['Give an honest opinion', 'Somebody has to.', [0.35, '“Nobody’s ever been straight with me about my music.” You’re given a signed copy.', { conf: 6 }, '“I see.” The key change is playing as you leave.', { conf: -9 }]]]),
  napkin: tale('oct nov feb', 'own', 'The owner has drawn a formation', '“It came to me at dinner. Three at the back, and then it gets interesting. It’s on this napkin. See that {boss} gets it.”', [
    ['Pass it on', 'The manager will know whose idea it was.', 'It has twelve players in it.', { conf: 5, rel: -8 }],
    ['Frame it', 'Flattering, and harmless.', 'It hangs in reception. Visitors think it’s a wine stain.', { conf: 2 }],
    ['Say you’ve passed it on', 'You’d better hope it never comes up.', [0.65, 'The owner’s pleased. The napkin’s in your drawer.', { conf: 5 }, 'It comes up.', { conf: -8, rel: -2 }]]], { if: g => boss(g) }),
  portrait: tale('oct jan mar', 'own', 'The portrait', '“I’ve had myself painted. It’s four metres tall. I thought the players’ tunnel.”', [
    ['Hang it in the tunnel', 'The owner will be delighted. The players will be watched.', 'The eyes follow you. Visiting teams have started to complain.', { conf: 7, mood: -4 }],
    ['Suggest the boardroom', 'Fewer people will see it.', '“Of course. The boardroom. More intimate.”', { conf: 2 }],
    ['Say it wouldn’t fit', 'You’d better have measured.', [0.5, 'It wouldn’t. You’re thanked for your honesty.', { mood: 2 }, 'It arrives with a tape measure and a builder.', { conf: -6 }]]], { if: g => g.me.own !== 2 }),
  nephew: tale('jul aug jan', 'own', 'My nephew needs a job', '“He’s very bright. He’s watched a great deal of football, some of it recently. He could sit with your scouts. He’d hardly be in the way.”', [
    ['Give him a desk in recruitment', 'The owner will remember it. One fewer report this month.', 'He’s renamed all the folders by lunchtime.', { conf: 8 }, g => { reports(-1)(g); then(g, 'nephew2', 2); }],
    ['Find him something in the ticket office', 'Safer for everyone.', 'He’s rather good at it, except on match days, when he can’t be found.', { conf: 2 }],
    ['Say there’s no vacancy', 'There’s plainly a vacancy.', '“I’ll tell his mother you said so.”', { conf: -7, rel: 2 }]], { if: g => g.me.own !== 2 && g.me.own !== 3 }),
  nephew2: tale('', 'chief', 'About the nephew', '“He’s emailed our target list to everyone he knows. That’s the bad news. The good news is that one of them’s an agent with something better.”', [
    ['Follow it up', 'It can’t get any worse.', [0.6, 'A proper lead. Your scouts can file two more reports this month.', { rel: 1 }, 'It got worse.', { conf: -4 }], (g, d, won) => won && reports(2)(g)],
    ['Move him to the ticket office', 'Where he should have started.', 'He thrives. Season tickets are up.', { cash: 3, conf: 1 }],
    ['Sack him', 'The owner’s own nephew.', 'The scouts buy you a drink. The owner doesn’t.', { rel: 4, conf: -9 }]]),
  radio: tale('jul aug jan', 'press', 'Your owner’s been on the radio', '“They promised a marquee signing. They said ‘marquee’ twice, then a name, then the line went funny. Can you confirm any of it?”', [
    ['Say anything’s possible', 'Everyone will expect something.', 'The ticket office phone rings until midnight.', { fans: 6, conf: 2, rel: -3 }],
    ['Say there’s a lovely marquee in the car park', 'Try your luck.', [0.6, 'They laugh. It’s forgotten by teatime.', { fans: 3 }, 'They send a photographer to the car park.', { fans: -4, conf: -2 }]],
    ['Say the owner got carried away', 'True. Dangerous.', 'The owner hears it, on the same station.', { conf: -8, rel: 3 }]]),
  takeover: tale('nov jan mar', 'press', 'Somebody’s looking at the books', '“I’m told there’s a buyer. They’ve been seen in the directors’ car park, measuring it. Is your owner selling up?”', [
    ['Say you’d welcome new money', 'It could happen. Your owner will read it.', 'Your owner reads it.', { conf: -6, fans: 5 }, next('takeover2', 1, 0.7)],
    ['Say you know nothing', 'Which is true.', 'The headline is “Club in the dark”.', { conf: 1 }, next('takeover2', 1, 0.3)],
    ['Say the owner’s going nowhere', 'Loyal. The fans may not cheer.', 'The owner rings to thank you, and asks who’s been talking.', { conf: 7, fans: -4 }]], { w: 0.45, rest: 45 }),
  takeover2: tale('', ['{n}', 'New owner'], 'The club’s been sold', (g, d) => `“I signed the papers last night. You come with the building, I’m told. I like most of what I’ve read about you.” The new owner is ${/^O/.test(OWNERS[d.o].n) ? 'an' : 'a'} ${OWNERS[d.o].n.toLowerCase()}. ${OWNERS[d.o].d}`, [
    ['Talk through your plans', 'A clean slate.', 'Two hours, three coffees and a great many notes. You’re staying.', { conf: 2 }],
    ['Ask for money first', 'Bold, on day one.', [0.5, '“I like that.” {£15} arrives on Monday.', { cash: 15 }, '“Let’s see some results first.”', { conf: -8 }]],
    ['Offer to step aside', 'You might be taken at your word.', [0.8, '“Don’t be daft.” You’re given a bigger desk.', { conf: 8 }, 'A pause that goes on too long. “Let’s see how it goes.”', { conf: -9 }]]],
  { make(g) { let o; do o = newOwner(g, club(g).tier); while (o.t === g.me.own); return { n: o.n, o: o.t }; } }),

  // ---- the training ground ----
  ketchup: tale('aug oct jan', 'chef', 'I’ve banned ketchup', '“They were putting it on salmon. I trained in Lyon. The players have asked for a meeting and they’re bringing a flip chart.”', [
    ['Back the chef', 'Fitter players, in a worse mood.', 'Somebody’s smuggling sachets in, in a boot bag.', { mood: -5 }, phys(0.8)],
    ['Ketchup on Fridays only', 'A treaty.', 'Both sides sign it. It’s framed in the canteen.', { mood: 2 }],
    ['Overrule the chef', 'The players will be delighted.', 'The chef cooks beige food for a week, in protest. Nobody notices.', { mood: 5, rel: -3 }, phys(1.15)]]),
  drone: tale('oct feb mar', 'asst', 'Somebody’s flying a drone over training', '“Two days before the big one. It watched our corners for ten minutes. It’s got their sticker on it.”', [
    ['Report it to the league', 'It might cost them. It might look petty.', [0.5, 'They’re fined. You’re insufferable for a week.', { conf: 3, fans: 3 }, 'They say it was filming birds.', { conf: -1 }]],
    ['Practise some nonsense for it', 'Give them something to think about.', 'Nine men lie down at the near post. The other lot spend all Friday preparing for it.', { mood: 3 }, lift(0.1)],
    ['Send up one of your own', 'Two can play.', [0.4, 'Useful pictures. You deny having them.', { conf: 1 }, 'It lands in their car park with your address on it.', { conf: -5, fans: 2 }], (g, d, won) => won && lift(0.3)(g)]]),
  goat: tale('nov feb mar', 'phys', 'There’s a goat in the treatment room', '“It’s part of a prank. I don’t know whose. It’s eaten the ultrasound gel and a very expensive knee brace.”', [
    ['Fine everyone', 'Somebody has to be the grown-up.', 'They pay up. The goat’s share arrives in hay.', { mood: -4, conf: 3, cash: 1 }],
    ['Find it a farm, and say no more', 'Everyone can live with that.', 'It’s been named after you.', { mood: 2 }],
    ['Put it in the owner’s parking space', 'You didn’t hear this from anyone.', [0.55, 'The owner has a photo taken with it. It’s the Christmas card.', { mood: 5, conf: 4 }, 'The owner has very white upholstery. Had.', { mood: 5, conf: -7 }]]]),
  party: tale('nov', ['The players’ committee', 'Dressing room'], 'The Christmas party', '“Nothing silly. A meal, some music, a bouncy castle. We’d need {£3}, and somebody to say yes to the bouncy castle.”', [
    ['Pay for it, and go along', 'You’ll see things.', [0.6, 'You win the dance-off. You never speak of it.', { cash: -3, mood: 7 }, 'The bouncy castle comes loose with the masseur on it.', { cash: -4, mood: 3, conf: -4 }]],
    ['Pay for it, with a curfew', 'Home by eleven.', 'Everyone’s home by eleven, or says so.', { cash: -3, mood: 4 }],
    ['No party until they’ve earned one', 'Stern.', 'They hold it anyway, and don’t invite you.', { mood: -7, conf: 3 }]], { w: 1.4 }),
  tour: tale('jul', 'comm', 'Where shall we go for pre-season?', '“A promoter will pay {£13} for three games in ten days, eleven hours away. Or there’s the usual place, with the hill and the bad showers.”', [
    ['Take the money', 'Long flights and tired legs.', 'They come back with tans and heavy legs.', { cash: 13, rel: -6, mood: -3 }, phys(1.3)],
    ['The hill and the bad showers', 'The manager’s choice.', 'They hate every minute and talk about nothing else for weeks.', { rel: 4, mood: 2, cash: -3 }, lift(0.1)],
    ['Stay at home and play local sides', 'Good for the town.', 'Nine goals against the brewery. Their keeper wants a photo with the scoreboard.', { fans: 5 }]], { w: 1.5 }),
  pods: tale('aug nov', 'phys', 'Sleep pods', '“They’re like an egg, but restful. Twenty minutes after lunch and they recover twice as fast. The study was done on otters, but still.”', [
    ['Buy six, for {£6}', 'Fewer injuries, if the otters are right.', 'There’s a rota, a waiting list and a lot of snoring.', { cash: -6, mood: 3 }, phys(0.75)],
    ['Buy one and see', 'Somebody’s going to be late for training.', 'It’s always occupied, and always by the same coach.', { cash: -1, mood: 1 }],
    ['Say they’ve got beds at home', 'So they have.', '“The otters would be disappointed in you.”', { mood: -1, conf: 1 }]]),
  kitman: tale('nov mar', 'kit', 'Thirty-one years of washing', '“I’ve done every game since I started, and that includes my wedding day. My knees have gone. I wanted to tell you before I told the washing machine.”', [
    ['A dinner, with every old player you can find', 'Costs {£3}. It’ll mean a lot to the whole place.', 'Two hundred people, one speech, no dry eyes.', { cash: -3, fans: 4, mood: 5 }, g => { g.me.staff.kit = anyone(g); }],
    ['Ask for one more season', 'Worth asking.', [0.5, '“One more, then.” The dressing room bangs the table.', { mood: 6 }, '“I’ve already bought the caravan.”', { mood: 1 }], (g, d, won) => { if (!won) g.me.staff.kit = anyone(g); }],
    ['Give a clock', 'Traditional.', 'It runs slow. So does everything in the laundry now.', { mood: -5, fans: -2 }, g => { g.me.staff.kit = anyone(g); }]]),
  hypnotist: tale('nov jan feb', ['{n}', 'Hypnotist'], 'I can cure your penalties', '“It’s all in the mind. I’ve worked with golfers, surgeons and one very nervous horse. {£3}, and they’ll never miss again.”', [
    ['Book the session', 'What harm could it do?', [0.5, 'They come out beaming. Nobody can remember why.', { cash: -3, mood: 7 }, 'Somebody clucks every time the whistle goes.', { cash: -3, mood: -3, fans: 3 }]],
    ['Try it on yourself first', 'For safety.', 'You give up biscuits. You weren’t trying to.', { cash: -1, conf: 1 }],
    ['Ask about the horse', 'You’re curious.', '“He’s doing well. He’s on the stage now.”', { mood: 1 }]], { make: one() }),
  meeting: tale('oct nov jan feb mar', 'asst', 'The players have held a meeting', '“No staff allowed. An hour and ten minutes. Somebody came out for biscuits halfway through, which I took as a good sign.”', [
    ['Ask to hear what was said', 'They might tell you.', [0.55, 'They want to train harder. You write it down before they change their minds.', { mood: 6 }, 'They clam up. The biscuits have gone too.', { mood: -3 }]],
    ['Leave it to the manager', 'That’s the job.', 'He’s grateful that you kept out of it.', { rel: 5 }],
    ['Read them the league table', 'They’ve seen it.', 'They’ve seen it. Now they’ve heard it in your voice.', { mood: -6, conf: 4 }]], { if: g => boss(g) && recent(g) < 0.9, w: 2.2, rest: 9 }),
  tshirts: tale('oct nov jan feb mar', 'comm', 'Somebody’s already printed the T-shirts', '“Outside the ground, from the back of a van. ‘WE’RE ON OUR WAY’. He won’t say where to. He’s sold hundreds.”', [
    ['Go into business with him', 'A share of the money, and possibly some bad luck.', 'The van gets a parking space and you get {£5}.', { cash: 5, fans: 2, conf: -3 }],
    ['Move him on', 'It’s tempting fate.', 'He moves thirty yards and puts the price up.', { conf: 2, fans: -3 }],
    ['Buy one for every player', 'They’re doing well. Let them know it.', [0.6, 'They wear them under their shirts all month.', { cash: -1, mood: 6 }, 'They relax. You can see it from the stand.', { cash: -1, mood: -4 }]]], { if: g => recent(g) > 2, w: 2, rest: 18 }),

  // ---- the office ----
  kitlaunch: tale('jul', 'comm', 'The new away shirt has leaked', '“It’s meant to be sunrise. People are saying traffic cone. We’ve got a warehouse full of them, and the launch is on Friday.”', [
    ['Launch it and look proud', 'They’re already paid for.', [0.45, 'It becomes a cult classic. You can see your fans from space.', { cash: 8, fans: 5 }, 'It sells eleven. Nine are to the designer’s family.', { cash: -2, fans: -5 }]],
    ['Make a joke of it', 'Fewer full-price sales, more goodwill.', 'You’re photographed directing traffic in it. It sells out, at half price.', { fans: 5, cash: 2, conf: -2 }],
    ['Start again in plain white, for {£8}', 'Dull and safe.', 'Nobody has an opinion about it. That was the idea.', { cash: -8, conf: 3 }]], { w: 1.3 }),
  intern: tale('aug nov jan mar', 'comm', 'The wrong account', '“Somebody on the social media desk forgot which account they were using. It’s about our nearest rivals. It’s very funny. It’s everywhere.”', [
    ['Leave it up', 'The fans would follow you anywhere.', 'It’s on a mug by Monday.', { fans: 9, conf: -6 }],
    ['Delete it and apologise', 'Nobody believes these, but they’re expected.', 'The apology gets shared too, with clown faces.', { conf: 4, fans: -3 }],
    ['Say you were hacked', 'By somebody very witty?', [0.35, 'Somehow this works.', { fans: 3 }, 'Nobody believes a word of it, for two whole days.', { fans: 2, conf: -5 }]]]),
  vat: tale('nov jan mar', 'fin', 'The taxman has a question about pasties', '“We’ve been treating them as cold food. They’re hot. That’s four years of pasties, and they’d like {£8}.”', [
    ['Pay it', 'Gone by the afternoon.', 'The receipt says “pasties”. It always will.', { cash: -8, conf: 2 }],
    ['Spread it over next season', 'A bit more, but later.', 'They agree, and add a little for their trouble.', {}, g => { g.me.owe[0] += cash(g, 10); }],
    ['Argue that they’re room temperature', 'It’ll take an expert.', [0.4, 'A professor of thermodynamics wins it for you in four minutes.', { cash: -2, conf: 4 }, 'The inspector has brought a thermometer.', { cash: -12, conf: -2 }]]]),
  memoir: tale('oct jan mar', 'press', 'Your old chairman has written a book', '“Chapter nine’s about the club. Chapter ten’s about you. I’ve got an early copy. It’s called ‘I Did Tell Them’.”', [
    ['Read chapter ten out at the supporters’ club', 'Get in first.', 'You do the voices. They ask for chapter eleven.', { fans: 7, conf: -2 }],
    ['Have a lawyer read it, for {£3}', 'Careful.', 'Forty pages come back with one correction. You’re now “tall”.', { cash: -3, conf: 2 }],
    ['Write your own', 'It’d have to be short.', [0.4, 'It outsells his.', { cash: 6 }, 'A reviewer calls it “a pamphlet”.', { fans: -2, conf: -2 }]]]),

  // ---- recruitment, sort of ----
  yacht: tale('jul aug jan', 'agent', 'A few days on a boat', '“Nothing formal. Some sun, some clients, a few other directors of football who can’t swim. You’d hear things.”', [
    ['Go', 'You’ll learn something, or regret something.', [0.6, 'You come home with sunburn and two more scouting reports.', { conf: -1 }, 'There’s a photo. You’re on an inflatable flamingo, shaking hands on something.', { fans: -5, conf: -5 }], (g, d, won) => won && reports(2)(g)],
    ['Send your head of recruitment', 'They could use the sun.', 'One extra scouting report, and a lot of stories that stop halfway.', { conf: -1 }, reports(1)],
    ['Stay at your desk', 'The owner will notice. So will the agent.', 'The owner walks past at seven and sees your light on.', { conf: 4 }]]),
  georgia: tale('oct nov', 'chief', 'We’ve lost a scout', '“I sent him to Georgia to look at a winger. He’s in the other Georgia. He’s at a high school game, and he says there’s a lad there worth watching.”', [
    ['Bring him home, for {£1}', 'Nothing lost.', 'He files an excellent report on the marching band.', { cash: -1, conf: 1 }],
    ['Let him stay a while, for {£2}', 'You never know.', 'He asks for another week, and a hat.', { cash: -2 }, next('georgia2', 2)],
    ['Send him to the right Georgia, for {£3}', 'Finish the job.', 'The winger’s gone. He comes back with a very good masseur instead.', { cash: -3, mood: 3 }]]),
  georgia2: tale('', 'chief', 'The lad from the wrong Georgia', (g, d) => `“${d.n}. Eighteen, a ${his[d.pos]}, and he plays like nobody’s ever told him not to. He’s raw. He’d cost the flight and ${wage(d.w)}.”`, [
    ['Sign him', 'He could become anything, including a story you tell.', '{n} arrives with one bag and a very large cousin.', { cash: -1, fans: 2 }, signs((g, d) => ({ n: d.n, pos: d.pos, age: 18, a: club(g).lvl - 14, p: norm(g, club(g).lvl + 2, 5), y: 3 }), 'w')],
    ['Tell him to finish school', 'Sensible.', 'He sends a postcard. His handwriting’s excellent.', { conf: 1 }]],
  { make: g => ({ n: person(g, 'USA'), nat: 'USA', pos: pick(g, ['ST', 'WG', 'MF', 'GK']), w: nice(wageFor(club(g).lvl - 14, 18)) }) }),
  postman: tale('jul aug', ['{n}', 'Postman'], 'Sixty-one goals on Sundays', '“I finish my round by noon. I’ve got my own boots. I’m not saying I’m the answer, but I’m a very punctual question.”', [
    ['Give him a trial', 'One in three, say your scouts.', [0.35, (g, d) => `He scores four and gets a contract. ${surname(d.n)} still finishes his round first.`, { fans: 7, mood: 2 }, 'He’s marvellous for eleven minutes, then has to sit down.', { fans: 3 }], signs((g, d) => ({ n: d.n, pos: 'ST', age: 24, a: club(g).lvl - 6, p: club(g).lvl - 3, y: 2 }))],
    ['Let him train with the under-21s', 'A good day out.', 'He brings their post as well now.', { fans: 3 }],
    ['Thank him for writing', 'He’s had worse from dogs.', 'Your reply’s on the Sunday league noticeboard.', { fans: -2 }]], { make: g => ({ n: person(g, 'ENG'), nat: 'ENG' }) }),
  raid: tale('oct nov jan', 'acad', 'They’re after our under-fourteens', '“Three of them, all on the same night, all by the same big club. They’ve offered compensation, and the parents have been shown a swimming pool.”', [
    ['Take the compensation: {£8}', 'Money now, weaker youngsters in the spring.', 'The pool has a wave machine. You never stood a chance.', { cash: 8, fans: -3 }, g => { g.me.crop = -3; }],
    ['Go round and see the families', 'It’ll take a fortnight of tea.', [0.6, 'All three stay. You’re put off sponge cake for life.', { fans: 4 }, 'Two go and one stays. His mum liked you.', { cash: 4, fans: 1 }], (g, d, won) => { if (!won) g.me.crop = -1.5; }],
    ['Spend {£7} on the academy', 'Better youngsters in the spring.', 'It isn’t a swimming pool, but it’s got a slide.', { cash: -7, mood: 1 }, g => { g.me.crop = 3; }]]),
};

// The new owner takes over the moment you answer, whatever you say.
const sold = STORIES.takeover2, meet = sold.act;
sold.act = (g, d, i) => { Object.assign(g.me, { own: d.o, oname: d.n, cut: OWNERS[d.o].cut, conf: 58, warned: 0 }); return meet(g, d, i); };
