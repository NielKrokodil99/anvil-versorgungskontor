// Manuell geprüfter Startkatalog, kein vollständiger oder automatisch aktueller Wiki-Export.
const wiki = name => `https://anvilempires.wiki.gg/wiki/${encodeURIComponent(name.replaceAll(' ', '_'))}`;
export const categories = ['Nahrung', 'Holz', 'Erze & Metalle', 'Materialien', 'Waffen', 'Rüstungen', 'Kleidung', 'Pfeile', 'Belagerung', 'Tiere', 'Schiffe & Transport'];
const groups = {
  Nahrung: [['Trencher Bread','Brot'],['Lost Bread','Arme Ritter'],['Boiled Cabbage','Gekochter Kohl'],['Boiled Eggs','Gekochte Eier'],['Water Pie','Fleischpastete'],['Egg Tarte','Eiertarte'],['Pemmikan','Pemmikan'],['Small Roasted Game','Kleiner Wildbraten'],['Roasted Hog’s Leg','Gebratene Wildschweinkeule'],['Berries','Beeren'],['Flour','Mehl'],['Cabbage','Kohl'],['Chicken Egg','Hühnerei'],['Common Meat','Fleisch'],['Deer Meat','Hirschfleisch'],['Boar Meat','Wildschweinfleisch'],['Equine Feed','Pferdefutter']],
  Holz: [['Wood Planks','Holzbretter'],['Reinforced Wood Planks','Verstärkte Holzbretter'],['North Astrian Pine Log','Kiefernstamm'],['Briar Spruce Log','Fichtenstamm'],['Mireland Beech Log','Buchenstamm'],['Dead Wood Log','Totholzstamm'],['Dead Wood Planks','Totholzbretter'],['Branches','Äste']],
  'Erze & Metalle': [['Iron ore','Eisenerz'],['Malachite Ore','Malachiterz'],['Cassiterite Ore','Zinnerz'],['Coal','Kohle'],['Iron Ingot','Eisenbarren'],['Copper Ingot','Kupferbarren'],['Tin Ingot','Zinnbarren'],['Bronze Ingot','Bronzebarren'],['Steel Ingot','Stahlbarren'],['Lead Ingot','Bleibarren'],['Rare Metals','Seltene Metalle'],['Silver','Silber']],
  Materialien: [['Fibre','Fasern'],['Strong Fibre','Starke Fasern'],['Linen','Leinen'],['Thin Pelt','Dünnes Fell'],['Thick Pelt','Dickes Fell'],['Thin Leather','Dünnes Leder'],['Thick Leather','Dickes Leder'],['Animal Fat','Tierfett'],['Animal Bones','Tierknochen'],['Flint','Feuerstein'],['Feathers','Federn'],['Copper Nails','Kupfernägel'],['Iron Armour Plating','Eisenpanzerplatte'],['Bronze Armour Plating','Bronzepanzerplatte'],['Rosin','Kolophonium'],['Rope','Seil'],['Water Bucket','Wassereimer'],['Barrel','Fass'],['Oil Flask','Ölflasche'],['Stone Bricks','Steinziegel'],['Mortar','Mörtel']],
  Waffen: [['Bronze Short Sword','Bronzekurzschwert'],['Iron Short Sword','Eisenkurzschwert'],['Iron Longsword','Eisenlangschwert'],['Bronze Spear','Bronzespeer'],['Iron Spear','Eisenspeer'],['Short Bow','Kurzbogen'],['Long Bow','Langbogen'],['Iron Mace','Eisenstreitkolben'],['Javelin','Wurfspeer']],
  Rüstungen: [['Crude Chest Armour','Einfache Brustrüstung'],['Crude Leg Armour','Einfacher Beinschutz'],['Crude Helmet','Einfacher Helm'],['Light Targe','Leichter Schild'],['Iron Shield','Eisenschild']],
  Kleidung: [['Common Garment','Gewöhnliches Oberteil'],['Common Bottoms','Gewöhnliche Hose'],['Light Garment','Leichtes Oberteil'],['Light Bottoms','Leichte Hose']],
  Pfeile: [['Crude Shortbow Arrows','Einfache Kurzbogenpfeile'],['Shortbow Arrows','Kurzbogenpfeile'],['Longbow Arrows','Langbogenpfeile'],['Scorpion Arrows','Skorpionbolzen'],['Catapult Boulder','Katapultgeschoss']],
  Belagerung: [['Catapult','Katapult'],['Scorpion','Skorpion'],['Battering Ram','Rammbock'],['Heavy Battering Ram','Schwerer Rammbock'],['Makeshift Battering Ram','Behelfsrammbock'],['Siege Tower','Belagerungsturm'],['Siege Ladder','Sturmleiter']],
  Tiere: [['Horse','Pferd'],['Donkey','Esel'],['Basic Saddle','Einfacher Sattel'],['Pack Saddle','Packsattel'],['Mill Harness','Mühlengeschirr']],
  'Schiffe & Transport': [['Cargo Ship','Frachtschiff'],['Small Boat','Kleines Boot'],['Caravan','Karawane'],['Resource Wagon','Ressourcenwagen'],['Hand Cart','Handkarren']]
};
groups['Erze & Metalle'].push(['Iron Ore Fragment','Eisenerzfragment'],['Malachite Fragments','Malachitfragmente'],['Cassiterite Fragments','Zinnsteinfragmente'],['Lead Fragments','Bleifragmente'],['Pulverized Coal','Kohlepulver']);
groups.Holz.push(['Wood Blank','Holzrohling']);
groups.Materialien.push(['Iron Sword Blade','Eisenschwertklinge'],['Iron Weapon Tip','Eisenwaffenspitze'],['Iron Tool Blade','Eisenwerkzeugklinge'],['Iron Axe Blade','Eisenaxtklinge'],['Bronze Sword Blade','Bronzeschwertklinge'],['Bronze Tip Blade','Bronzespeerspitze'],['Sinew Bow String','Sehnenbogensehne'],['Wheat Sheaf','Weizengarbe'],['Cabbage Seed','Kohlsamen']);
groups.Materialien.push(['Flax','Flachs'],['Strong Sinew','Starke Sehne']);
groups['Erze & Metalle']=groups['Erze & Metalle'].filter(([id])=>id!=='Copper Ingot');
groups.Waffen.push(['Crude Short Sword','Einfaches Kurzschwert'],['Crude Shortbow','Einfacher Kurzbogen']);
groups.Rüstungen.push(['Light Helmet','Leichter Helm'],['Light Chest Armour','Leichte Brustrüstung'],['Light Leg Armour','Leichter Beinschutz'],['Reinforced Helmet','Verstärkter Helm'],['Reinforced Chest Armour','Verstärkte Brustrüstung'],['Reinforced Leg Armour','Verstärkter Beinschutz'],['Heavy Helmet','Schwerer Helm'],['Heavy Chest Armour','Schwere Brustrüstung'],['Heavy Leg Armour','Schwerer Beinschutz']);
const noMarketSale=new Set(['Common Garment','Common Bottoms','Common Meat','Deer Meat','Boar Meat','Silver']);
export const catalog = Object.entries(groups).flatMap(([category, entries]) => entries.map(([id,name]) => ({id,name,category,source:wiki(id),marketSale:!noMarketSale.has(id)})));
// Form: Produkt, Ausbeute, Station, Zutaten. Qualitäts-, Brennstoff- und Werkzeugkosten separat prüfen.
const verified = [
 ['Flour',1,'Grain Mill',{'Wheat Sheaf':1}],
 ['Equine Feed',2,'Grain Mill',{'Cabbage Seed':1}],
 ['Linen',1,'Drying Rack',{'Flax':1}],
 ['Thick Leather',1,'Drying Rack',{'Thick Pelt':1}],
 ['Sinew Bow String',1,'Drying Rack',{'Strong Sinew':1}],
 ['Copper Nails',6,'Town Workshop',{'Malachite Fragments':1}],
 ['Makeshift Battering Ram',1,'Bauplatz',{'Wood Planks':10,'Copper Nails':5}],
 ['Basic Saddle',1,'Advanced Workbench',{'Thin Leather':1,'Wood Planks':1,'Rope':1}],
 ['Mill Harness',1,'Advanced Workbench',{'Thin Leather':1,'Wood Planks':2,'Linen':1}],
 ['Iron Ore Fragment',4,'Smashing Plate',{'Iron ore':1}],
 ['Iron Ingot',1,'Furnace',{'Iron Ore Fragment':3}],
 ['Steel Ingot',1,'Furnace',{'Iron Ore Fragment':3,'Pulverized Coal':3}],
 ['Iron Sword Blade',1,'Stone Anvil',{'Iron Ingot':1}],
 ['Iron Armour Plating',1,'Stone Anvil',{'Iron Ingot':1}],
 ['Iron Weapon Tip',1,'Stone Anvil',{'Iron Ingot':1}],
 ['Iron Tool Blade',1,'Stone Anvil',{'Iron Ingot':1}],
 ['Iron Axe Blade',1,'Stone Anvil',{'Iron Ingot':1}],
 ['Wood Blank',1,'Workbench',{'Wood Planks':1}],
 ['Iron Short Sword',1,'Advanced Workbench',{'Iron Sword Blade':1,'Wood Blank':1}],
 ['Iron Longsword',1,'Advanced Workbench',{'Iron Sword Blade':1,'Wood Blank':1,'Tin Ingot':1}],
 ['Bronze Short Sword',1,'Workbench',{'Bronze Sword Blade':1,'Wood Blank':1}],
 ['Bronze Spear',1,'Workbench',{'Bronze Tip Blade':1,'Wood Blank':1}],
 ['Iron Spear',1,'Town Workshop',{'Iron Weapon Tip':1,'Wood Blank':1}],
 ['Iron Mace',1,'Advanced Workbench',{'Iron Axe Blade':1,'Wood Blank':1,'Rosin':1,'Lead Ingot':1}],
 ['Short Bow',1,'Advanced Workbench',{'Wood Planks':2,'Sinew Bow String':1}],
 ['Long Bow',1,'Advanced Workbench',{'Dead Wood Planks':3,'Sinew Bow String':2,'Linen':1,'Rosin':1}],
 ['Crude Short Sword',1,'Workbench',{'Branches':2,'Flint':2}],
 ['Crude Shortbow',1,'Workbench',{'Branches':3,'Fibre':4}],
 ['Crude Shortbow Arrows',20,'Workbench',{'Branches':2,'Flint':2}],
 ['Shortbow Arrows',20,'Advanced Workbench',{'Wood Planks':2,'Feathers':2,'Flint':3}],
 ['Scorpion Arrows',10,'Advanced Workbench',{'Wood Planks':1,'Feathers':1,'Lead Ingot':1,'Rosin':1}],
 ['Javelin',8,'Advanced Workbench',{'Iron Weapon Tip':1,'Wood Planks':1,'Lead Ingot':1}],
 ['Light Garment',1,'Advanced Workbench',{'Linen':2,'Fibre':3}],
 ['Trencher Bread',1,'Oven',{'Flour':2,'Water Bucket':1}],
 ['Lost Bread',1,'Oven',{'Trencher Bread':1,'Chicken Egg':1,'Animal Fat':1}],
 ['Boiled Cabbage',1,'Hearth',{'Cabbage':2,'Water Bucket':1}],
 ['Boiled Eggs',1,'Hearth',{'Chicken Egg':2,'Water Bucket':1}],
 ['Water Pie',1,'Oven',{'Flour':2,'Deer Meat':1,'Boiled Cabbage':1}],
 ['Egg Tarte',1,'Oven',{'Chicken Egg':2,'Flour':1,'Cabbage':1}],
 ['Pemmikan',1,'Hearth',{'Common Meat':1,'Berries':2}],
 ['Small Roasted Game',1,'Oven',{'Common Meat':1}],
 ['Roasted Hog’s Leg',1,'Hearth',{'Boar Meat':1}],
 ['Wood Planks',5,'Sawbuck',{'North Astrian Pine Log':1}],
 ['Reinforced Wood Planks',1,'Town Workshop',{'Wood Planks':1,'Copper Nails':1}],
 ['Thin Leather',1,'Drying Rack',{'Thin Pelt':1}],
 ['Longbow Arrows',20,'Advanced Workbench',{'Wood Planks':2,'Feathers':2,'Flint':3}],
 ['Barrel',1,'Advanced Workbench',{'Wood Planks':1}],
 ['Pack Saddle',1,'Advanced Workbench',{'Thin Leather':1,'Barrel':1,'Linen':1}],
 ['Oil Flask',2,'Advanced Workbench',{'Thin Leather':1,'Animal Fat':2,'Strong Fibre':1}],
 ['Light Targe',1,'Workbench',{'Wood Planks':1,'Bronze Armour Plating':1,'Thin Leather':2}],
 ['Crude Chest Armour',1,'Town Workshop',{'Fibre':1,'Thin Leather':1}],
 ['Crude Leg Armour',1,'Town Workshop',{'Flint':1,'Fibre':2}],
 ['Crude Helmet',1,'Town Workshop',{'Flint':1,'Fibre':2}],
 ['Iron Shield',1,'Advanced Workbench',{'Reinforced Wood Planks':1,'Iron Armour Plating':1,'Thick Leather':2}],
 ['Light Bottoms',1,'Advanced Workbench',{'Linen':1,'Fibre':1}],
 ['Cargo Ship',1,'Bauplatz',{'Iron Ingot':8,'Reinforced Wood Planks':35,'Strong Fibre':3,'Thick Leather':6,'Rope':5}],
 ['Catapult',1,'Bauplatz',{'Reinforced Wood Planks':15,'Animal Fat':15,'Steel Ingot':3,'Strong Fibre':20}],
 ['Battering Ram',1,'Bauplatz',{'Iron Ingot':10,'Reinforced Wood Planks':10,'Animal Fat':10,'Strong Fibre':3}],
 ['Heavy Battering Ram',1,'Bauplatz',{'Reinforced Wood Planks':15,'Animal Fat':10,'Steel Ingot':12,'Strong Fibre':5}],
 ['Siege Tower',1,'Bauplatz',{'Reinforced Wood Planks':60,'Animal Fat':15,'Steel Ingot':20,'Linen':15,'Lead Ingot':15,'Rosin':15}]
];
const sourceOverrides = {
 'Equine Feed':'Grain Mill','Thick Leather':'Drying Rack','Makeshift Battering Ram':'Copper Nails','Basic Saddle':'ProductionTable','Mill Harness':'Linen',
 'Iron Ingot':'Iron Ore Fragment','Steel Ingot':'Iron Ore Fragment','Iron Armour Plating':'Iron Ingot','Iron Weapon Tip':'Iron Ingot','Iron Tool Blade':'Iron Ingot','Iron Axe Blade':'Iron Ingot',
 'Iron Longsword':'Iron Sword Blade','Bronze Short Sword':'Wood Blank','Bronze Spear':'Wood Blank','Iron Spear':'Wood Blank','Iron Mace':'Wood Blank',
 'Crude Shortbow':'Branches','Crude Shortbow Arrows':'Branches','Shortbow Arrows':'Feathers','Scorpion Arrows':'Trade Resource','Javelin':'Trade Resource',
 'Wood Planks':'North Astrian Pine Log', 'Longbow Arrows':'Flint',
 'Pack Saddle':'Barrel', 'Oil Flask':'Thin Leather', 'Light Targe':'Thin Leather', 'Crude Chest Armour':'Thin Leather',
 'Crude Leg Armour':'Flint','Crude Helmet':'Flint', 'Iron Shield':'Reinforced Wood Planks',
 'Cargo Ship':'Strong Fibre', 'Catapult':'Strong Fibre', 'Battering Ram':'Strong Fibre', 'Heavy Battering Ram':'Strong Fibre', 'Siege Tower':'Reinforced Wood Planks',
 'Lost Bread':'Trencher Bread', 'Water Pie':'Guide:Cooking', 'Egg Tarte':'Guide:Cooking', 'Pemmikan':'Guide:Cooking', 'Boiled Eggs':'Guide:Cooking', 'Boiled Cabbage':'Guide:Cooking', 'Small Roasted Game':'Guide:Cooking', 'Roasted Hog’s Leg':'Guide:Cooking'
};
export const recipes = verified.map(([item,output,station,ingredients])=>({item,output,station,ingredients,source:wiki(sourceOverrides[item]||item),checked:'2026-11-04',note:'Eine geprüfte Herstellungsvariante. Brennstoff, Werkzeug, Qualität und Fraktionsvarianten sind nicht eingerechnet.'}));
export const itemMap = new Map(catalog.map(i=>[i.id,i]));
export const recipeMap = new Map(recipes.map(r=>[r.item,r]));
export function materialPlan(lines) {
 const needed = new Map(), nodes = new Set(), visiting = new Set(), order=[];
 function visit(id) { if(visiting.has(id)) throw Error('Zyklus im Rezept'); if(nodes.has(id))return; visiting.add(id); for(const child of Object.keys(recipeMap.get(id)?.ingredients||{}))visit(child); visiting.delete(id); nodes.add(id); order.push(id); }
 for(const line of lines){visit(line.item);needed.set(line.item,(needed.get(line.item)||0)+line.quantity);}
 const steps=[], materials=[];
 for(const id of order.reverse()) { const quantity=needed.get(id)||0, recipe=recipeMap.get(id); if(recipe){const batches=Math.ceil(quantity/recipe.output);steps.push({item:id,quantity,batches,produced:batches*recipe.output,station:recipe.station});for(const [child,n]of Object.entries(recipe.ingredients))needed.set(child,(needed.get(child)||0)+batches*n);}else materials.push({item:id,quantity,reason:['Horse','Donkey'].includes(id)?'Zähmung / Zucht':'Beschaffen oder fehlendes Rezept im Wiki prüfen'}); }
 return {steps,materials,note:'Planung anhand der hinterlegten Rezepte. Positionen ohne Rezept bleiben als Beschaffungsbedarf stehen; Brennstoff, Werkzeug und Qualitätsanforderungen sind zusätzlich zu prüfen.'};
}
