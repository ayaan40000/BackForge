// Builds data/foods.json from the table below: node tools/make_foods.mjs data/foods.json
// Muse may edit data/foods.json directly instead; keep ids stable.
// id | name | cat | kcal | p | c | f | fiber | servings "label:g;label:g" | aliases "a,b" | unit(g/ml) | tags
const T = `
roti|Roti / chapati (no ghee)|grains|264|9|52|2.5|7|1 roti:40;2 rotis:80;3 rotis:120|phulka,chapati,fulka|g|
paratha|Paratha, plain|grains|326|7.5|45|13|5|1 paratha:80|parantha|g|
aloo-paratha|Aloo paratha|grains|260|5.5|36|10.5|3.5|1 paratha:120|potato paratha|g|
naan|Naan|grains|290|9.6|50.5|5.7|2.2|1 naan:90|butter naan|g|
bajra-roti|Bajra / jowar roti|grains|280|8|50|5|6|1 roti:45|millet roti,jowar,bhakri|g|
rice-white|Rice, white, cooked|grains|130|2.7|28.2|0.3|0.4|1 katori:150;1 cup:160;1 plate:250|chawal,steamed rice|g|
rice-brown|Rice, brown, cooked|grains|123|2.7|25.6|1|1.6|1 katori:150;1 cup:160||g|
rice-basmati|Basmati rice, cooked|grains|121|3.5|25.2|0.4|0.4|1 katori:150;1 cup:160||g|
jeera-rice|Jeera rice|grains|160|3|27|4.5|0.6|1 katori:150;1 plate:250|cumin rice|g|
pulao|Veg pulao|grains|150|3|25|4.5|1.5|1 katori:150;1 plate:250|pilaf|g|
curd-rice|Curd rice|grains|130|3.5|20|4|0.5|1 katori:150;1 plate:250|thayir sadam|g|
khichdi|Khichdi|grains|120|4.5|19|3|2|1 katori:150;1 plate:250||g|
oats|Oats, dry|grains|379|13.2|67.7|6.5|10.1|40 g:40;1/2 cup:40|rolled oats,porridge oats|g|
oatmeal|Oatmeal, cooked in water|grains|71|2.5|12|1.5|1.7|1 bowl:240|porridge|g|
bread-white|Bread, white|grains|265|9|49|3.2|2.7|1 slice:28;2 slices:56|toast|g|
bread-wheat|Bread, whole wheat|grains|247|13|41|3.4|7|1 slice:32;2 slices:64|brown bread,toast|g|
pav|Pav / bun|grains|270|8.5|48|4.8|2|1 pav:40;2 pav:80|bun,roll|g|
bagel|Bagel|grains|257|10|50|1.6|2.3|1 bagel:100||g|
tortilla|Tortilla, wheat|grains|304|8|50|8|3.5|1 tortilla:45|wrap|g|
pasta|Pasta, cooked|grains|158|5.8|30.9|0.9|1.8|1 cup:140;1 plate:250|spaghetti,penne|g|
noodles-instant|Instant noodles (dry block)|grains|446|9|60|18.5|2|1 pack:70|maggi,ramen|g|
quinoa|Quinoa, cooked|grains|120|4.4|21.3|1.9|2.8|1 cup:185;1 katori:150||g|
dalia|Dalia / broken wheat, cooked|grains|88|3.1|18.6|0.2|4.5|1 bowl:200|bulgur,cracked wheat|g|
poha|Poha|grains|180|3.5|30|5|1.5|1 plate:200|flattened rice,aval|g|
upma|Upma|grains|190|4.5|27|7|1.5|1 plate:200|rava upma|g|
idli|Idli|grains|130|4|27|0.5|1.4|1 idli:40;2 idlis:80;4 idlis:160||g|
dosa|Dosa, plain|grains|168|3.9|28|4.4|1|1 dosa:80||g|
masala-dosa|Masala dosa|grains|190|4|27|7.2|2|1 dosa:180||g|
uttapam|Uttapam|grains|170|4.5|27|5|1.5|1 uttapam:120||g|
cornflakes|Cornflakes|grains|370|7.5|84|0.4|3.3|1 bowl:30;1 cup:28|cereal|g|
muesli|Muesli|grains|362|10|66|6.5|8|1 bowl:45|granola|g|
potato|Potato, boiled|grains|88|1.9|20|0.1|1.8|1 medium:150|aloo|g|
sweet-potato|Sweet potato, baked|grains|92|2|20.7|0.2|3.3|1 medium:130|shakarkandi|g|
dal-tadka|Dal tadka (toor)|legumes|120|6.5|15|4|3|1 katori:150;1 bowl:250|dal fry,arhar dal,lentil curry|g|
moong-dal|Moong dal, cooked|legumes|106|7|15|2|3|1 katori:150|yellow dal|g|
dal-makhani|Dal makhani|legumes|160|6.5|14|8.5|4|1 katori:150|black dal|g|
chole|Chole / chana masala|legumes|150|7|18|5.5|6|1 katori:150|chickpea curry,chana|g|
rajma|Rajma curry|legumes|140|6.5|17|5|5.5|1 katori:150|kidney bean curry|g|
sambar|Sambar|legumes|64|3|8.5|2|2|1 katori:150;1 bowl:250||g|
rasam|Rasam|legumes|35|1|5|1.2|0.8|1 katori:150||g|
kadhi|Kadhi|legumes|90|3|8|5|0.5|1 katori:150|kadhi pakora|g|
chickpeas|Chickpeas, boiled|legumes|164|8.9|27.4|2.6|7.6|1 cup:165;1 katori:150|kabuli chana,garbanzo|g|
kala-chana|Kala chana, boiled|legumes|163|9|26|2.6|8|1 katori:150|black chickpeas|g|
kidney-beans|Kidney beans, boiled|legumes|127|8.7|22.8|0.5|6.4|1 cup:177|rajma|g|
lentils|Lentils, boiled|legumes|116|9|20|0.4|7.9|1 cup:198|masoor|g|
black-beans|Black beans, boiled|legumes|132|8.9|23.7|0.5|8.7|1 cup:172||g|
sprouts|Sprouts salad|legumes|97|7|15|1|4|1 bowl:150|moong sprouts|g|
tofu|Tofu, firm|legumes|144|17.3|2.8|8.7|2.3|100 g:100;1/2 block:200||g|
soya-chunks|Soya chunks, dry|legumes|345|52|33|0.5|13|30 g dry:30;50 g dry:50|nutrela,tvp,meal maker|g|
hummus|Hummus|legumes|166|7.9|14.3|9.6|6|2 tbsp:30;1/4 cup:60||g|
besan-chilla|Besan chilla|legumes|190|9|22|7.5|4|1 chilla:80;2 chillas:160|gram flour pancake|g|
paneer|Paneer|dairy|280|18|3.5|22|0|50 g:50;100 g:100;1 cube:15|cottage cheese indian|g|
paneer-butter-masala|Paneer butter masala|indian|200|8|8|15.5|1.5|1 katori:150|paneer makhani,shahi paneer|g|
palak-paneer|Palak paneer|indian|144|7.5|6|10|2.5|1 katori:150|saag paneer|g|
butter-chicken|Butter chicken|indian|180|13|6|11.5|1|1 katori:150;1 bowl:250|murgh makhani|g|
chicken-curry|Chicken curry|indian|150|14|4.5|8.5|1|1 katori:150;1 bowl:250|chicken masala|g|
chicken-tikka|Chicken tikka|indian|166|25|3|6|0.5|6 pieces:150;100 g:100||g|
tandoori-chicken|Tandoori chicken (meat)|indian|151|24|2.5|5|0.3|1 leg:120;half chicken:250||g|
chicken-biryani|Chicken biryani|indian|182|9|22|6.5|1|1 plate:300;1 katori:150|biryani|g|
veg-biryani|Veg biryani|indian|159|3.5|25|5|2|1 plate:300||g|
mutton-curry|Mutton curry|indian|202|15|4|14|1|1 katori:150|goat curry,gosht|g|
keema|Keema|indian|219|16|5|15|1.5|1 katori:150|mince curry|g|
egg-curry|Egg curry|indian|148|8.5|5|10.5|1|1 katori (2 eggs):150||g|
egg-bhurji|Egg bhurji|indian|182|11|3|14|0.5|2-egg serving:130|scrambled eggs indian|g|
fish-curry|Fish curry|indian|122|13|4|6|0.5|1 katori:150||g|
fish-fry|Fish fry|indian|229|20|8|13|0.5|1 piece:100||g|
mixed-veg|Mixed veg sabzi|indian|91|2.5|9|5|3|1 katori:150|sabji,vegetable curry|g|
aloo-gobi|Aloo gobi|indian|103|2.5|11|5.5|3|1 katori:150||g|
aloo-sabzi|Aloo sabzi|indian|122|2|15|6|2|1 katori:150|potato curry|g|
bhindi|Bhindi masala|indian|113|2.5|9|7.5|4|1 katori:150|okra|g|
raita|Raita|indian|59|3|5|3|0.5|1 katori:100||g|
samosa|Samosa|indian|310|5|32|18|2.5|1 samosa:80||g|
pakora|Pakora / bhaji|indian|315|7|28|19.5|3|4 pieces:80|pakoda,bhajji|g|
dhokla|Dhokla|indian|160|6|25|4|1.5|2 pieces:80||g|
medu-vada|Medu vada|indian|291|9|30|15|3|1 vada:50||g|
vada-pav|Vada pav|indian|288|6|38|12.5|2.5|1 vada pav:130||g|
pav-bhaji|Pav bhaji (bhaji only)|indian|122|3|14|6|3|1 plate bhaji:200||g|
bhatura|Bhatura|indian|331|7|42|15|1.5|1 bhatura:80||g|
momos-veg|Momos, veg (steamed)|indian|156|5|25|4|2|6 pieces:150||g|
momos-chicken|Momos, chicken (steamed)|indian|178|9|22|6|1|6 pieces:150||g|
hakka-noodles|Hakka noodles|indian|183|4|26|7|1.5|1 plate:250|chowmein|g|
fried-rice|Fried rice|indian|170|4|26|5.5|1|1 plate:250||g|
pani-puri|Pani puri|indian|180|3.5|30|5|2|6 puris:90|golgappa,puchka|g|
gulab-jamun|Gulab jamun|sweets|326|4.5|50|12|0.5|1 piece:40||g|
rasgulla|Rasgulla|sweets|186|4|38|2|0|1 piece:50||g|
jalebi|Jalebi|sweets|383|2|60|15|0.5|2 pieces:50||g|
kheer|Kheer|sweets|149|4|22|5|0.3|1 katori:150|rice pudding,payasam|g|
suji-halwa|Suji halwa|sweets|331|4|45|15|1|1 katori:100|sheera|g|
chikki|Peanut chikki|sweets|497|13|55|25|4|1 piece:25||g|
ladoo|Besan ladoo|sweets|480|9|50|27|3|1 ladoo:35|laddu|g|
barfi|Barfi|sweets|420|9|55|18|1|1 piece:30|kaju katli|g|
cake|Cake|sweets|373|5|50|17|1|1 slice:80||g|
donut|Donut|sweets|449|5|51|25|1.5|1 donut:60|doughnut|g|
cookie|Chocolate chip cookie|sweets|494|5.5|64|24|2|1 cookie:15;3 cookies:45|biscuit|g|
ice-cream|Ice cream, vanilla|sweets|209|3.5|24|11|0.5|1 scoop:65;1 cup:130||g|
dark-chocolate|Dark chocolate 70%|sweets|602|7.8|46|43|11|1 square:10;1/4 bar:25||g|
milk-chocolate|Milk chocolate|sweets|536|7.6|59|30|3|1 bar:40;1 square:6|dairy milk|g|
chicken-breast|Chicken breast, cooked|protein|165|31|0|3.6|0|100 g:100;150 g:150;1 breast:170|grilled chicken|g|
chicken-breast-raw|Chicken breast, raw|protein|120|22.5|0|2.6|0|100 g:100;200 g:200||g|
chicken-thigh|Chicken thigh, cooked, skinless|protein|209|26|0|10.9|0|1 thigh:110;100 g:100||g|
egg|Egg, whole|protein|143|12.6|0.7|9.5|0|1 egg:50;2 eggs:100;3 eggs:150|anda,boiled egg|g|
egg-white|Egg white|protein|52|10.9|0.7|0.2|0|1 white:33;4 whites:132||g|
omelette|Omelette (2 eggs, oil)|protein|153|10.6|0.6|12|0|1 omelette:120||g|
goat|Goat / mutton, cooked|protein|143|27|0|3|0|100 g:100||g|
beef-mince|Beef mince 85% lean, cooked|protein|250|26|0|15|0|100 g:100|ground beef|g|
steak|Steak, sirloin, cooked|protein|206|29|0|9.6|0|1 steak:200;100 g:100|beef|g|
salmon|Salmon, cooked|protein|206|22|0|12.4|0|1 fillet:150;100 g:100||g|
tuna|Tuna, canned in water|protein|116|25.5|0|0.8|0|1 can drained:120||g|
prawns|Prawns, cooked|protein|99|24|0.2|0.3|0|100 g:100|shrimp|g|
white-fish|White fish / rohu, cooked|protein|110|21|0|2.5|0|1 fillet:120;100 g:100|fish|g|
turkey|Turkey breast|protein|134|30|0|1.5|0|100 g:100;3 slices:60||g|
ham|Ham|protein|145|21|1.5|6|0|2 slices:40||g|
bacon|Bacon, cooked|protein|541|37|1.4|42|0|1 slice:8;3 slices:24||g|
sausage|Sausage, pork|protein|303|13|2|27|0|1 sausage:50||g|
milk-full|Milk, full cream|dairy|61|3.2|4.8|3.3|0|1 glass:250;1 cup:240;splash:30|doodh,whole milk|ml|
milk-toned|Milk, toned / 1.5 %|dairy|47|3.4|4.9|1.5|0|1 glass:250;1 cup:240|semi skimmed|ml|
milk-skim|Milk, skimmed|dairy|35|3.4|5|0.1|0|1 glass:250;1 cup:240||ml|
soy-milk|Soy milk, unsweetened|dairy|40|3.3|2|1.8|0.5|1 glass:250||ml|
curd|Curd / dahi, full fat|dairy|62|3.5|4.7|3.3|0|1 katori:150;1 cup:245|yogurt,dahi|g|
greek-yogurt|Greek yogurt, nonfat|dairy|59|10.3|3.6|0.4|0|1 pot:170;1 cup:245|hung curd|g|
greek-yogurt-full|Greek yogurt, full fat|dairy|97|9|4|5|0|1 pot:170||g|
cottage-cheese|Cottage cheese, low fat|dairy|69|12.4|2.7|1|0|1/2 cup:113||g|
cheddar|Cheddar cheese|dairy|402|25|1.3|33|0|1 slice:20;30 g:30|cheese|g|
mozzarella|Mozzarella|dairy|277|28|3|17|0|30 g:30;1 cup grated:110||g|
cream-cheese|Cream cheese|dairy|346|6|4|34|0|1 tbsp:15||g|
butter|Butter|fats|733|0.9|0.1|81|0|1 tsp:5;1 tbsp:14|makhan|g|
ghee|Ghee|fats|900|0|0|100|0|1 tsp:5;1 tbsp:14||g|
olive-oil|Olive oil|fats|884|0|0|100|0|1 tsp:5;1 tbsp:14||g|
cooking-oil|Cooking oil (vegetable)|fats|884|0|0|100|0|1 tsp:5;1 tbsp:14|sunflower oil,mustard oil|g|
coconut-oil|Coconut oil|fats|892|0|0|99|0|1 tsp:5;1 tbsp:14||g|
mayonnaise|Mayonnaise|fats|681|1|0.6|75|0|1 tbsp:14||g|
ketchup|Ketchup|fats|112|1|27|0.1|0.3|1 tbsp:17||g|
honey|Honey|fats|304|0.3|82|0|0.2|1 tsp:7;1 tbsp:21||g|
sugar|Sugar|fats|387|0|100|0|0|1 tsp:4;1 tbsp:12|cheeni|g|
jam|Jam|fats|278|0.4|69|0.1|1|1 tbsp:20||g|
coconut-chutney|Coconut chutney|fats|213|2.5|8|19|4|2 tbsp:30||g|
green-chutney|Green chutney|fats|60|2|8|2.5|3|1 tbsp:15|mint chutney,pudina|g|
pickle|Pickle (achar)|fats|181|1|6|17|2|1 tbsp:15|achaar|g|
whey|Whey protein powder|supplements|398|78|8|6|0|1 scoop:30;2 scoops:60|protein powder|g|
plant-protein|Plant protein powder|supplements|386|75|8|6|4|1 scoop:30||g|
mass-gainer|Mass gainer|supplements|387|15|75|3|1|1 serving:100||g|
creatine|Creatine monohydrate|supplements|0|0|0|0|0|1 scoop:5||g|
protein-bar|Protein bar|supplements|380|33|35|12|5|1 bar:60||g|
protein-shake|Protein shake, ready to drink|supplements|61|10|3|1|0|1 bottle:330||ml|
spinach|Spinach|veg|23|2.9|3.6|0.4|2.2|1 cup raw:30;1 katori cooked:150|palak|g|
broccoli|Broccoli|veg|34|2.8|6.6|0.4|2.6|1 cup:90||g|
tomato|Tomato|veg|18|0.9|3.9|0.2|1.2|1 medium:120|tamatar|g|
onion|Onion|veg|42|1.1|9.3|0.1|1.7|1 medium:110|pyaz|g|
cucumber|Cucumber|veg|15|0.7|3.6|0.1|0.5|1 cup:120;1 whole:300|kheera|g|
carrot|Carrot|veg|44|0.9|9.6|0.2|2.8|1 medium:60|gajar|g|
salad|Green salad|veg|17|1.2|3.3|0.2|2|1 bowl:100||g|
bell-pepper|Bell pepper|veg|26|1|6|0.3|2.1|1 medium:120|capsicum|g|
cauliflower|Cauliflower|veg|25|1.9|5|0.3|2|1 cup:100|gobi|g|
mushrooms|Mushrooms|veg|22|3.1|3.3|0.3|1|1 cup:70||g|
peas|Green peas|veg|83|5.4|14.5|0.4|5.1|1/2 cup:80|matar|g|
corn|Sweet corn|veg|101|3.3|19|1.4|2.7|1 cob:100;1/2 cup:80|bhutta|g|
avocado|Avocado|veg|174|2|8.5|14.7|6.7|1/2 avocado:70||g|
beans-green|Green beans|veg|31|1.8|7|0.2|2.7|1 cup:100|french beans|g|
cabbage|Cabbage|veg|25|1.3|5.8|0.1|2.5|1 cup:90|patta gobi|g|
banana|Banana|fruit|89|1.1|22.8|0.3|2.6|1 medium:118;1 small:90|kela|g|
apple|Apple|fruit|52|0.3|13.8|0.2|2.4|1 medium:180|seb|g|
orange|Orange|fruit|47|0.9|11.8|0.1|2.4|1 orange:130|santra|g|
mango|Mango|fruit|60|0.8|15|0.4|1.6|1 cup:165;1 mango:200|aam|g|
grapes|Grapes|fruit|69|0.7|18|0.2|0.9|1 cup:150|angoor|g|
papaya|Papaya|fruit|43|0.5|10.8|0.3|1.7|1 cup:145|papita|g|
watermelon|Watermelon|fruit|30|0.6|7.6|0.2|0.4|1 cup:150;1 slice:280|tarbooz|g|
strawberries|Strawberries|fruit|32|0.7|7.7|0.3|2|1 cup:150||g|
blueberries|Blueberries|fruit|57|0.7|14.5|0.3|2.4|1 cup:150||g|
pomegranate|Pomegranate|fruit|83|1.7|18.7|1.2|4|1 cup seeds:175|anar|g|
guava|Guava|fruit|68|2.6|14.3|1|5.4|1 guava:100|amrood|g|
pineapple|Pineapple|fruit|50|0.5|13|0.1|1.4|1 cup:165||g|
pear|Pear|fruit|57|0.4|15|0.1|3.1|1 medium:180||g|
dates|Dates|fruit|282|2.5|75|0.4|8|1 date:8;3 dates:24;1 medjool:24|khajur|g|
raisins|Raisins|fruit|299|3.1|79|0.5|3.7|1 tbsp:10;small box:40|kishmish|g|
almonds|Almonds|nuts|579|21|21.6|49.9|12.5|10 almonds:12;1 handful:28|badam|g|
peanuts|Peanuts, roasted|nuts|585|24|21|50|8.5|1 handful:28;1/4 cup:36|moongphali|g|
peanut-butter|Peanut butter|nuts|588|25|20|50|6|1 tbsp:16;2 tbsp:32||g|
cashews|Cashews|nuts|553|18|30|44|3.3|10 cashews:15;1 handful:28|kaju|g|
walnuts|Walnuts|nuts|654|15|14|65|6.7|5 halves:10;1 handful:28|akhrot|g|
chia|Chia seeds|nuts|486|17|42|31|34|1 tbsp:12||g|
flax|Flax seeds|nuts|534|18|29|42|27|1 tbsp:10|alsi|g|
pumpkin-seeds|Pumpkin seeds|nuts|559|30|11|49|6|1 tbsp:10;1 handful:28||g|
makhana|Makhana (fox nuts), roasted|nuts|347|9.7|77|0.1|14|1 bowl:25|lotus seeds|g|
trail-mix|Trail mix|nuts|462|14|45|29|5|1 handful:30||g|
chips|Potato chips|snacks|536|7|53|34.6|4|small pack:28;pack:52|crisps,lays|g|
namkeen|Namkeen / bhujia|snacks|550|12|40|38|4|1 bowl:30|mixture,chivda|g|
marie-biscuit|Marie biscuit|snacks|436|7|75|12|2|1 biscuit:7;4 biscuits:28||g|
digestive|Digestive biscuit|snacks|473|7|64|21|3.5|1 biscuit:15;2 biscuits:30||g|
popcorn|Popcorn, air-popped|snacks|387|13|78|4.5|14.5|1 cup:8;1 bowl:25||g|
granola-bar|Granola bar|snacks|463|8|65|19|4|1 bar:40||g|
rice-cake|Rice cake|snacks|387|8|82|2.8|4.2|1 cake:9;2 cakes:18||g|
pizza|Pizza, margherita|fastfood|250|11|30|9.5|2|1 slice:107;2 slices:214||g|
pizza-pepperoni|Pizza, pepperoni|fastfood|290|12.5|30|13|2|1 slice:110||g|
burger|Burger, beef|fastfood|254|13|28|10|1.5|1 burger:150||g|
chicken-burger|Burger, chicken|fastfood|249|12.5|25|11|1.5|1 burger:180||g|
fries|French fries|fastfood|312|3.4|41|15|3.8|small:71;medium:117;large:154|chips|g|
fried-chicken|Fried chicken|fastfood|260|20|9|16|0.5|1 piece:120||g|
sandwich-veg|Sandwich, veg|fastfood|199|6|28|7|2.5|1 sandwich:150||g|
sandwich-chicken|Sandwich, chicken|fastfood|221|13|22|9|2|1 sandwich:180||g|
burrito|Burrito, chicken|fastfood|191|10|22|7|3|1 burrito:300||g|
wrap-shawarma|Shawarma / chicken wrap|fastfood|230|13|22|10|1.5|1 roll:250|kathi roll,frankie|g|
sushi|Sushi roll|fastfood|146|6|25|2.5|1|6 pieces:150||g|
caesar-salad|Caesar salad with chicken|fastfood|132|10|5|8|1.5|1 bowl:250||g|
soup-tomato|Tomato soup|fastfood|40|1|7|1|1|1 bowl:250||ml|
chai|Masala chai (milk, sugar)|drinks|50|1.5|7.5|1.5|0|1 cup:150;1 mug:250|tea,cha|ml|
coffee-black|Coffee, black|drinks|2|0.3|0|0|0|1 cup:240||ml|
latte|Latte (whole milk)|drinks|57|3|4.5|3|0|small:240;medium:350;large:470|cappuccino,coffee with milk|ml|
filter-coffee|Filter coffee (milk, sugar)|drinks|60|1.8|8.5|2|0|1 tumbler:150||ml|
tea-plain|Tea / green tea, no sugar|drinks|1|0|0.2|0|0|1 cup:240|green tea|ml|
cola|Cola / soft drink|drinks|42|0|10.6|0|0|1 can:330;1 glass:250|coke,pepsi,soda|ml|
diet-cola|Diet soft drink|drinks|1|0|0|0|0|1 can:330|zero|ml|
orange-juice|Orange juice|drinks|46|0.7|10.4|0.2|0.2|1 glass:250||ml|
sugarcane-juice|Sugarcane juice|drinks|72|0.2|18|0|0|1 glass:250|ganne ka ras|ml|
coconut-water|Coconut water|drinks|19|0.7|3.7|0.2|1.1|1 coconut:300;1 glass:250|nariyal pani|ml|
lassi|Lassi, sweet|drinks|90|3|14|2.5|0|1 glass:250||ml|
chaas|Buttermilk / chaas|drinks|25|1.5|2.5|1|0|1 glass:250|mattha,buttermilk|ml|
smoothie|Fruit smoothie|drinks|63|1|14|0.3|1.2|1 glass:300||ml|
energy-drink|Energy drink|drinks|45|0|11|0|0|1 can:250||ml|
beer|Beer|drinks|43|0.5|3.6|0|0|1 bottle:330;1 pint:500||ml|alcohol
wine|Wine|drinks|85|0.1|2.6|0|0|1 glass:150||ml|alcohol
spirits|Whisky / vodka / rum|drinks|231|0|0|0|0|1 peg:30;large peg:60;1 shot:30|whiskey,vodka,rum,gin|ml|alcohol
`;
const cats = { grains: 'Grains & breads', legumes: 'Dals & legumes', indian: 'Indian dishes', protein: 'Meat, fish & eggs', dairy: 'Dairy', veg: 'Vegetables', fruit: 'Fruit', nuts: 'Nuts & seeds', fats: 'Oils, sauces & sugar', sweets: 'Sweets & desserts', snacks: 'Snacks', fastfood: 'Fast food & takeaway', drinks: 'Drinks', supplements: 'Supplements' };
const foods = T.trim().split('\n').map(l => { const [id, name, cat, kcal, p, c, f, fiber, sv, al, unit, tags] = l.split('|'); return { id, name, cat, kcal: +kcal, p: +p, c: +c, f: +f, fiber: +fiber, per: 100, unit: unit || 'g', servings: sv.split(';').map(s => { const [label, g] = s.split(':'); return { label, g: +g }; }), ...(al ? { aliases: al.split(',') } : {}), ...(tags ? { tags: tags.split(',') } : {}) }; });
const doc = { version: 1, note: 'Per 100 g (or 100 ml for drinks). Approximate values from USDA FoodData Central and the Indian Food Composition Tables (IFCT 2017); home recipes vary — log what you see. Muse: data zone. Never rename an id (it keys your logs).', categories: cats, foods };
const fs = await import('fs');
let out = JSON.stringify(doc, null, 1).replace(/\{\n\s+"label": "([^"]+)",\n\s+"g": (\d+)\n\s+\}/g, '{ "label": "$1", "g": $2 }');
fs.writeFileSync(process.argv[2], out + '\n');
console.log(foods.length, 'foods');
