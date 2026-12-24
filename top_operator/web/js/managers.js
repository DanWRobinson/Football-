// Real managers: how each likes to play. The squad pages give a manager's formation but not his style, so the
// styles of the better-known ones are set here by judgement. Everyone else gets one from his name, so he is at
// least the same man in every career. Styles are numbered as in STYLE (values.js).
const POSSESSION = 0, PRESS = 1, COUNTER = 2, DIRECT = 3, BLOCK = 4;
const KNOWN = {
  [POSSESSION]: ['Mikel Arteta', 'Pep Guardiola', 'Enzo Maresca', 'Fabian Hürzeler', 'Xabi Alonso', 'Roberto De Zerbi', 'Daniel Farke', 'Russell Martin', 'Arne Slot',
    'Kieran McKenna', 'Liam Rosenior', 'Chris Davies', 'Brian Barry-Murphy', 'Scott Parker', 'Richie Wellens', 'Ian Evatt', 'Liam Manning', 'Luke Williams', 'Martí Cifuentes',
    'Paul Cook', 'Scott Lindsey', 'Karl Robinson', 'Michael Carrick', 'Will Still', 'Ryan Mason', 'Tony Mowbray'],
  [PRESS]: ['Andoni Iraola', 'Mauricio Pochettino', 'Matthias Jaissle', 'Marco Rose', 'Eddie Howe', 'Gerhard Struber', 'Daniel Stendel', 'Valérien Ismaël', 'Kim Hellberg', 'Rob Edwards',
    'Paul Warne', 'Michael Skubala', 'Danny Cowley'],
  [COUNTER]: ['Unai Emery', 'Frank Lampard', 'Oliver Glasner', 'Ruben Amorim', 'Vítor Pereira', 'Régis Le Bris', 'Mark Robins', 'Philippe Clement', 'Julien Stéphan', 'Marco Silva'],
  [DIRECT]: ['Keith Andrews', 'Thomas Frank', 'Nathan Jones', 'Chris Wilder', 'Alex Neil', 'Phil Parkinson', 'Neil Harris', 'Gareth Ainsworth', 'Steve Evans', 'Steve Cotterill', 'Michael Duff',
    'Dave Challinor', 'Graham Alexander', 'Darrell Clarke', 'Paul Hurst', 'Kevin Nolan', 'Graham Coughlan'],
  [BLOCK]: ['David Moyes', 'Sean Dyche', 'Nuno Espírito Santo', 'John Eustace', 'Gary Rowett', 'Steve Bruce', 'Paul Heckingbottom', 'Ryan Lowe'] };
const BY = new Map(Object.entries(KNOWN).flatMap(([st, l]) => l.map(n => [n, +st])));
const sum = n => [...n].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 9973, 7);
export const styleOf = n => BY.get(n) ?? sum(n) % 5;

// FotMob's formations, as the nearest one the game knows. Index into FORM (values.js).
const SHAPE = { '4-3-3': 0, '4-4-2': 1, '3-5-2': 2, '4-3-1-2': 3, '4-1-3-2': 3, '4-1-2-1-2': 3, '3-4-3': 4, '5-4-1': 4, '4-2-3-1': 5, '4-1-4-1': 6, '4-5-1': 6, '3-4-2-1': 7,
  '5-3-2': 8, '3-4-1-2': 2, '3-1-4-2': 2, '4-4-1-1': 1, '4-3-2-1': 0, '4-2-2-2': 1, '3-3-3-1': 7 };
export const shapeOf = (f, n) => SHAPE[f] ?? sum(n) % 9;
