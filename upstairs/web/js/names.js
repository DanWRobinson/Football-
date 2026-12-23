// Invented people. Used for managers, owners, staff, agents, and youngsters who come through later.
import { pick, weighted } from './rng.js';

const POOL = {
  ENG: ['Alfie Archie Bailey Callum Danny Elliot Frankie George Harvey Isaac Jamie Kieran Lewis Mason Nathan Ollie Reece Sonny Tyler Zach', 'Ashdown Birkett Cawthorne Dunmore Eastwick Fairhurst Garside Hollis Ingham Kershaw Lockwood Marsden Naylor Oakes Pickering Radcliffe Stubbs Thackeray Whitlock Yardley Braithwaite Colclough Entwistle Greatorex Hebden'],
  SCO: ['Angus Blair Calum Ewan Finlay Greig Hamish Lachlan Rory Struan', 'Abernethy Baird Carmichael Drummond Farquhar Galbraith Kinnaird Lennie Moncrieff Strachan'],
  WAL: ['Aled Carwyn Dewi Emyr Gethin Iwan Macsen Osian Rhodri Tomos', 'Bebb Craddock Gwilym Heulyn Llewelyn Maddocks Prosser Tudor Vaughan Yorath'],
  IRL: ['Cathal Cian Darragh Eoin Fionn Lorcan Oisin Padraig Senan Tadhg', 'Brannigan Cullinane Devanney Fogarty Hanlon Kilbride Lenihan Mulcahy Scanlon Tierney'],
  FRA: ['Adrien Bastien Corentin Dorian Florent Hugo Loic Mathis Quentin Yanis', 'Barbier Chevallier Delorme Fabre Guignard Lacombe Marchand Pasquier Rousselot Vasseur'],
  ESP: ['Alvaro Borja Dani Gorka Hugo Iker Jon Marcos Ruben Unai', 'Arribas Bermejo Cabrera Echeverri Galarza Iturbe Lozano Montalvo Quintana Zubiri'],
  GER: ['Bjarne Emil Fabian Jannik Kilian Lasse Moritz Nico Timo Valentin', 'Ackermann Brandl Dietz Eberhardt Hollmann Kessel Lindner Reinhold Steinke Wendt'],
  NED: ['Bram Daan Freek Guus Jelle Koen Luuk Mees Sven Thijs', 'Bosman Dekkers Hoekstra Kuipers Lammers Postma Ruiter Schouten Verhagen Wijnen'],
  POR: ['Afonso Diogo Duarte Goncalo Henrique Martim Nuno Rafa Tiago Vasco', 'Amaral Brandao Carrico Figueira Lourenco Magalhaes Pimenta Quaresmao Sobral Varandas'],
  BRA: ['Caio Davi Erick Igor Juninho Kaua Luan Matheus Renan Thiago', 'Andrade Barreto Coutinhas Figueiredo Guedes Lacerda Moraes Peixoto Sampaio Valadares'],
  ITA: ['Alessio Brando Dario Edoardo Fabrizio Giacomo Jacopo Lorenzo Pietro Tommaso', 'Bellandi Carraro Fontanesi Galimberti Locatini Marchetti Pellizzari Rinaldini Santoro Zanetti'],
  DEN: ['Asger Emil Frederik Jeppe Kasper Lasse Mads Oliver Rasmus Villads', 'Bakke Damsbo Friis Holmgaard Juhl Krogh Lund Mortensen Overby Vestergren'],
  NGA: ['Chidi Emeka Femi Ifeanyi Kelechi Obinna Segun Tobi Uche Wale', 'Adebisi Balogun Chukwu Ekwueme Ibekwe Nwankwo Ogunleye Okoro Olatunji Uzoma'],
  SEN: ['Abdou Alioune Cheikh Ibou Lamine Mamadou Moussa Ousmane Pape Souleymane', 'Badji Cissokho Diatta Faye Gningue Mbaye Ndour Samb Tounkara Wade'],
  JPN: ['Daichi Haruto Kaito Kenta Ren Riku Sota Takumi Yuma Yuto', 'Arakawa Fujimoto Hoshino Ishikawa Kobayakawa Matsuda Nishida Okazawa Sakurai Uchida'],
  USA: ['Austin Brody Caden Dylan Ethan Hunter Jaxon Logan Tanner Wyatt', 'Beckwith Callahan Driscoll Everhart Halvorsen Kowalczyk Lindqvist Maddox Pruitt Sandoval'],
};
const SPLIT = Object.fromEntries(Object.entries(POOL).map(([k, [f, l]]) => [k, [f.split(' '), l.split(' ')]]));
const NATS = Object.keys(SPLIT);
const HOME = { ENG: 60, SCO: 5, WAL: 5, IRL: 6 };

export const nation = (g, home) => weighted(g, NATS, n => home ? (HOME[n] || 2) : (HOME[n] ? 2 : 8));
export function person(g, nat) {
  const [f, l] = SPLIT[nat] || SPLIT.ENG;
  return `${pick(g, f)} ${pick(g, l)}`;
}
const F = 'Anita Bernadette Carol Diane Farah Gillian Helen Imogen Judith Lorraine Maureen Nadia Priya Rosalind Sheila Tamsin Yvonne'.split(' ');
export const anyone = g => (pick(g, [0, 1]) ? `${pick(g, F)} ${pick(g, SPLIT.ENG[1])}` : person(g, 'ENG'));
