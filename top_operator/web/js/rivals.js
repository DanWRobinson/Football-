// Who won't do business with whom. Set by hand from how often these clubs have really traded: correct it here.
// Never: no direct sales either way. A player can still cross over once his contract is up.
const NEVER = `liverpool v man united, liverpool v everton, man united v man city, arsenal v tottenham, chelsea v tottenham, newcastle v sunderland,
aston villa v birmingham, west brom v wolves, nottm forest v derby, west ham v millwall, crystal palace v brighton, sheffield united v sheffield weds,
burnley v blackburn, preston v blackpool, bristol city v bristol rvs, cardiff v swansea, norwich v ipswich, southampton v portsmouth, stoke v port vale,
watford v luton, wimbledon v mk dons, oxford v swindon, peterborough v cambridge, mansfield v chesterfield, plymouth v exeter, colchester v southend,
scunthorpe v grimsby, ~real madrid v ~barcelona, ~real madrid v ~ath madrid, ~porto v ~benfica, ~benfica v ~sp lisbon, ~ajax v ~feyenoord,
~roma v ~lazio, ~paris sg v ~marseille, ~sevilla v ~betis, ~ath bilbao v ~sociedad`;
// Rarely: it happens now and then, at a price, and the fans mind.
const RARELY = `liverpool v man city, man united v leeds, man united v arsenal, tottenham v west ham, chelsea v fulham, chelsea v qpr, fulham v qpr, fulham v brentford,
brentford v qpr, crystal palace v millwall, crystal palace v charlton, charlton v millwall, aston villa v wolves, aston villa v west brom, aston villa v coventry,
birmingham v wolves, birmingham v west brom, birmingham v coventry, coventry v leicester, leicester v nottm forest, leicester v derby, nottm forest v notts county,
stoke v wolves, middlesbrough v newcastle, middlesbrough v sunderland, leeds v huddersfield, leeds v bradford, leeds v hull, leeds v sheffield united,
leeds v sheffield weds, huddersfield v bradford, barnsley v sheffield weds, barnsley v sheffield united, barnsley v doncaster, barnsley v rotherham, doncaster v rotherham,
rotherham v sheffield united, rotherham v sheffield weds, hull v grimsby, hull v scunthorpe, lincoln v grimsby, lincoln v scunthorpe, blackburn v preston,
blackburn v bolton, bolton v preston, bolton v wigan, burnley v preston, blackpool v fleetwood, blackpool v fylde, bristol city v cardiff, bristol city v swindon,
bristol rvs v swindon, cardiff v newport county, southampton v bournemouth, portsmouth v bournemouth, portsmouth v plymouth, reading v oxford, reading v swindon,
wycombe v oxford, wycombe v colchester, crewe v port vale, wrexham v shrewsbury, wrexham v tranmere, walsall v shrewsbury, mansfield v notts county,
northampton v peterborough, exeter v yeovil, cheltenham v forest green, rochdale v oldham, gillingham v swindon, leyton orient v southend, aldershot v woking,
gateshead v hartlepool, york v scunthorpe, york v harrogate, barrow v carlisle, ~barcelona v ~espanol, ~porto v ~sp lisbon, ~ajax v ~psv, ~feyenoord v ~psv,
~milan v ~inter, ~juventus v ~torino, ~juventus v ~inter, ~bayern munich v ~dortmund, ~lens v ~lille, ~fc koln v ~leverkusen`;

const read = (t, n) => t.split(',').map(x => [...x.trim().split(' v '), n]);
export const PAIRS = [...read(NEVER, 2), ...read(RARELY, 1)];
const BY = new Map(PAIRS.flatMap(([a, b, n]) => [[`${a}|${b}`, n], [`${b}|${a}`, n]]));
export const feud = (a, b) => BY.get(`${a}|${b}`) || 0;              // 2 never, 1 rarely, 0 no history

// ---- managers don't go back, or straight over the road ----
export const part = (g, m, cid) => { (m.was ||= {})[cid] = g.year; };
export function shun(g, m, cid) {
  if (cid === g.me.club && m.i === g.me.left) return true;
  return Object.entries(m.was || {}).some(([id, y]) => (id === cid ? g.year - y < 5 : g.year - y < 2 && feud(id, cid) === 2));
}
