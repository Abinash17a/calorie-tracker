export interface SeedFoodServing {
  id: string;
  food_id: string;
  serving_name: string;
  weight_g: number;
}

export const INITIAL_FOOD_SERVINGS: SeedFoodServing[] = [
  // Rice
  {
    id: "serving-white-rice-small-bowl",
    food_id: "food-white-rice-cooked",
    serving_name: "Small bowl",
    weight_g: 100,
  },
  {
    id: "serving-white-rice-medium-bowl",
    food_id: "food-white-rice-cooked",
    serving_name: "Medium bowl",
    weight_g: 150,
  },
  {
    id: "serving-white-rice-large-bowl",
    food_id: "food-white-rice-cooked",
    serving_name: "Large bowl",
    weight_g: 200,
  },

  // Brown Rice
  {
    id: "serving-brown-rice-small-bowl",
    food_id: "food-brown-rice-cooked",
    serving_name: "Small bowl",
    weight_g: 100,
  },
  {
    id: "serving-brown-rice-medium-bowl",
    food_id: "food-brown-rice-cooked",
    serving_name: "Medium bowl",
    weight_g: 150,
  },
  {
    id: "serving-brown-rice-large-bowl",
    food_id: "food-brown-rice-cooked",
    serving_name: "Large bowl",
    weight_g: 200,
  },

  // Oats (dry)
  {
    id: "serving-oats-40g",
    food_id: "food-oats-dry",
    serving_name: "1 serving",
    weight_g: 40,
  },
  {
    id: "serving-oats-half-cup",
    food_id: "food-oats-dry",
    serving_name: "Half cup",
    weight_g: 40,
  },
  {
    id: "serving-oats-one-cup",
    food_id: "food-oats-dry",
    serving_name: "1 cup",
    weight_g: 80,
  },

  // Fruits
  {
    id: "serving-banana-small",
    food_id: "food-banana",
    serving_name: "Small banana",
    weight_g: 100,
  },
  {
    id: "serving-banana-medium",
    food_id: "food-banana",
    serving_name: "Medium banana",
    weight_g: 118,
  },
  {
    id: "serving-banana-large",
    food_id: "food-banana",
    serving_name: "Large banana",
    weight_g: 136,
  },

  {
    id: "serving-apple-small",
    food_id: "food-apple",
    serving_name: "Small apple",
    weight_g: 150,
  },
  {
    id: "serving-apple-medium",
    food_id: "food-apple",
    serving_name: "Medium apple",
    weight_g: 180,
  },
  {
    id: "serving-apple-large",
    food_id: "food-apple",
    serving_name: "Large apple",
    weight_g: 220,
  },

  // Eggs
  {
    id: "serving-egg-small",
    food_id: "food-whole-egg",
    serving_name: "Small egg",
    weight_g: 38,
  },
  {
    id: "serving-egg-medium",
    food_id: "food-whole-egg",
    serving_name: "Medium egg",
    weight_g: 50,
  },
  {
    id: "serving-egg-large",
    food_id: "food-whole-egg",
    serving_name: "Large egg",
    weight_g: 56,
  },

  // Dairy
  {
    id: "serving-milk-one-glass",
    food_id: "food-milk-whole",
    serving_name: "1 glass",
    weight_g: 250,
  },
  {
    id: "serving-milk-half-glass",
    food_id: "food-milk-whole",
    serving_name: "Half glass",
    weight_g: 125,
  },

  {
    id: "serving-paneer-50g",
    food_id: "food-paneer",
    serving_name: "Small portion",
    weight_g: 50,
  },
  {
    id: "serving-paneer-100g",
    food_id: "food-paneer",
    serving_name: "100g portion",
    weight_g: 100,
  },

  // Pulses
  {
    id: "serving-lentils-small-bowl",
    food_id: "food-lentils-cooked",
    serving_name: "Small bowl",
    weight_g: 100,
  },
  {
    id: "serving-lentils-medium-bowl",
    food_id: "food-lentils-cooked",
    serving_name: "Medium bowl",
    weight_g: 150,
  },

  {
    id: "serving-chickpeas-small-bowl",
    food_id: "food-chickpeas-cooked",
    serving_name: "Small bowl",
    weight_g: 100,
  },
  {
    id: "serving-chickpeas-medium-bowl",
    food_id: "food-chickpeas-cooked",
    serving_name: "Medium bowl",
    weight_g: 150,
  },

  // Meat
  {
    id: "serving-chicken-100g",
    food_id: "food-chicken-breast-cooked",
    serving_name: "Small portion",
    weight_g: 100,
  },
  {
    id: "serving-chicken-150g",
    food_id: "food-chicken-breast-cooked",
    serving_name: "Large portion",
    weight_g: 150,
  },

  // Vegetables
  {
    id: "serving-potato-small",
    food_id: "food-potato-boiled",
    serving_name: "Small potato",
    weight_g: 100,
  },
  {
    id: "serving-potato-medium",
    food_id: "food-potato-boiled",
    serving_name: "Medium potato",
    weight_g: 150,
  },
  {
    id: "serving-potato-large",
    food_id: "food-potato-boiled",
    serving_name: "Large potato",
    weight_g: 200,
  },

  // Roti & Bread & Grains
  {
    id: "serving-roti-1pc",
    food_id: "food-whole-wheat-roti",
    serving_name: "1 roti",
    weight_g: 35,
  },
  {
    id: "serving-roti-2pcs",
    food_id: "food-whole-wheat-roti",
    serving_name: "2 rotis",
    weight_g: 70,
  },
  {
    id: "serving-bread-1slice",
    food_id: "food-whole-wheat-bread",
    serving_name: "1 slice",
    weight_g: 28,
  },
  {
    id: "serving-bread-2slices",
    food_id: "food-whole-wheat-bread",
    serving_name: "2 slices",
    weight_g: 56,
  },
  {
    id: "serving-quinoa-1cup",
    food_id: "food-quinoa-cooked",
    serving_name: "1 cup cooked",
    weight_g: 185,
  },
  {
    id: "serving-idli-1pc",
    food_id: "food-idli",
    serving_name: "1 idli",
    weight_g: 40,
  },
  {
    id: "serving-idli-3pcs",
    food_id: "food-idli",
    serving_name: "3 idlis",
    weight_g: 120,
  },

  // Fruits & Vegetables
  {
    id: "serving-orange-medium",
    food_id: "food-orange",
    serving_name: "Medium orange",
    weight_g: 131,
  },
  {
    id: "serving-mango-1cup",
    food_id: "food-mango",
    serving_name: "1 cup diced",
    weight_g: 165,
  },
  {
    id: "serving-strawberries-1cup",
    food_id: "food-strawberries",
    serving_name: "1 cup",
    weight_g: 152,
  },
  {
    id: "serving-blueberries-1cup",
    food_id: "food-blueberries",
    serving_name: "1 cup",
    weight_g: 148,
  },
  {
    id: "serving-broccoli-1cup",
    food_id: "food-broccoli-cooked",
    serving_name: "1 cup",
    weight_g: 156,
  },
  {
    id: "serving-spinach-1cup",
    food_id: "food-spinach-raw",
    serving_name: "1 cup",
    weight_g: 30,
  },
  {
    id: "serving-sweet-potato-medium",
    food_id: "food-sweet-potato-baked",
    serving_name: "Medium sweet potato",
    weight_g: 114,
  },
  {
    id: "serving-tomato-medium",
    food_id: "food-tomato-raw",
    serving_name: "Medium tomato",
    weight_g: 123,
  },
  {
    id: "serving-cucumber-half",
    food_id: "food-cucumber-raw",
    serving_name: "Half cucumber",
    weight_g: 150,
  },

  // Eggs, Dairy, Meat & Fish
  {
    id: "serving-boiled-egg-1",
    food_id: "food-boiled-egg",
    serving_name: "1 large egg",
    weight_g: 50,
  },
  {
    id: "serving-boiled-egg-2",
    food_id: "food-boiled-egg",
    serving_name: "2 large eggs",
    weight_g: 100,
  },
  {
    id: "serving-egg-white-1",
    food_id: "food-egg-white",
    serving_name: "1 egg white",
    weight_g: 33,
  },
  {
    id: "serving-greek-yogurt-cup",
    food_id: "food-greek-yogurt-plain",
    serving_name: "170g container",
    weight_g: 170,
  },
  {
    id: "serving-curd-bowl",
    food_id: "food-curd-whole-milk",
    serving_name: "1 bowl",
    weight_g: 150,
  },
  {
    id: "serving-cheddar-slice",
    food_id: "food-cheddar-cheese",
    serving_name: "1 slice",
    weight_g: 28,
  },
  {
    id: "serving-salmon-fillet",
    food_id: "food-salmon-cooked",
    serving_name: "1 fillet",
    weight_g: 150,
  },
  {
    id: "serving-tuna-can",
    food_id: "food-tuna-canned-water",
    serving_name: "1 drained can",
    weight_g: 142,
  },

  // Oils, Nuts, Pulses, Supplements & Beverages
  {
    id: "serving-butter-tbsp",
    food_id: "food-butter",
    serving_name: "1 tbsp",
    weight_g: 14,
  },
  {
    id: "serving-olive-oil-tbsp",
    food_id: "food-olive-oil",
    serving_name: "1 tbsp",
    weight_g: 14,
  },
  {
    id: "serving-tofu-serving",
    food_id: "food-tofu-firm",
    serving_name: "100g block",
    weight_g: 100,
  },
  {
    id: "serving-black-beans-halfcup",
    food_id: "food-black-beans-cooked",
    serving_name: "Half cup",
    weight_g: 86,
  },
  {
    id: "serving-almonds-handful",
    food_id: "food-almonds",
    serving_name: "1 oz (23 almonds)",
    weight_g: 28,
  },
  {
    id: "serving-peanut-butter-tbsp",
    food_id: "food-peanut-butter",
    serving_name: "1 tbsp",
    weight_g: 16,
  },
  {
    id: "serving-peanut-butter-2tbsp",
    food_id: "food-peanut-butter",
    serving_name: "2 tbsp",
    weight_g: 32,
  },
  {
    id: "serving-whey-1scoop",
    food_id: "food-whey-protein",
    serving_name: "1 scoop",
    weight_g: 30,
  },
  {
    id: "serving-coffee-1cup",
    food_id: "food-black-coffee",
    serving_name: "1 cup",
    weight_g: 240,
  },

  // Indian Standards Servings
  {
    id: "serving-phulka-1pc",
    food_id: "food-phulka-chapati",
    serving_name: "1 phulka",
    weight_g: 30,
  },
  {
    id: "serving-phulka-2pcs",
    food_id: "food-phulka-chapati",
    serving_name: "2 phulkas",
    weight_g: 60,
  },
  {
    id: "serving-plain-paratha-1pc",
    food_id: "food-plain-paratha",
    serving_name: "1 paratha",
    weight_g: 65,
  },
  {
    id: "serving-aloo-paratha-1pc",
    food_id: "food-aloo-paratha",
    serving_name: "1 stuffed paratha",
    weight_g: 120,
  },
  {
    id: "serving-poha-1bowl",
    food_id: "food-poha-cooked",
    serving_name: "1 katori / bowl",
    weight_g: 150,
  },
  {
    id: "serving-upma-1bowl",
    food_id: "food-upma-cooked",
    serving_name: "1 katori / bowl",
    weight_g: 150,
  },
  {
    id: "serving-plain-dosa-1pc",
    food_id: "food-plain-dosa",
    serving_name: "1 dosa",
    weight_g: 80,
  },
  {
    id: "serving-masala-dosa-1pc",
    food_id: "food-masala-dosa",
    serving_name: "1 masala dosa",
    weight_g: 160,
  },
  {
    id: "serving-besan-chilla-1pc",
    food_id: "food-besan-chilla",
    serving_name: "1 chilla",
    weight_g: 75,
  },
  {
    id: "serving-toor-dal-1katori",
    food_id: "food-toor-dal-cooked",
    serving_name: "1 katori",
    weight_g: 150,
  },
  {
    id: "serving-moong-dal-1katori",
    food_id: "food-moong-dal-cooked",
    serving_name: "1 katori",
    weight_g: 150,
  },
  {
    id: "serving-rajma-1katori",
    food_id: "food-rajma-cooked",
    serving_name: "1 katori",
    weight_g: 160,
  },
  {
    id: "serving-chole-1katori",
    food_id: "food-chole-masala",
    serving_name: "1 katori",
    weight_g: 160,
  },
  {
    id: "serving-sambar-1katori",
    food_id: "food-sambar",
    serving_name: "1 katori",
    weight_g: 150,
  },
  {
    id: "serving-palak-paneer-1katori",
    food_id: "food-palak-paneer",
    serving_name: "1 katori",
    weight_g: 160,
  },
  {
    id: "serving-bhindi-1katori",
    food_id: "food-bhindi-sabzi",
    serving_name: "1 katori",
    weight_g: 120,
  },
  {
    id: "serving-jeera-rice-1bowl",
    food_id: "food-jeera-rice",
    serving_name: "1 bowl",
    weight_g: 160,
  },
  {
    id: "serving-chicken-biryani-1plate",
    food_id: "food-chicken-biryani",
    serving_name: "1 plate",
    weight_g: 300,
  },
  {
    id: "serving-ghee-1tsp",
    food_id: "food-ghee",
    serving_name: "1 tsp",
    weight_g: 5,
  },
  {
    id: "serving-ghee-1tbsp",
    food_id: "food-ghee",
    serving_name: "1 tbsp",
    weight_g: 14,
  },
  {
    id: "serving-chaas-1glass",
    food_id: "food-buttermilk-chaas",
    serving_name: "1 glass",
    weight_g: 250,
  },
  {
    id: "serving-makhana-1bowl",
    food_id: "food-makhana-roasted",
    serving_name: "1 bowl",
    weight_g: 25,
  },
  {
    id: "serving-sprouts-1cup",
    food_id: "food-moong-sprouts",
    serving_name: "1 cup",
    weight_g: 100,
  },
  {
    id: "serving-chai-1cup",
    food_id: "food-masala-chai",
    serving_name: "1 cup",
    weight_g: 150,
  },

  // Extended Indian Food Servings
  {
    id: "serving-jowar-bhakri-1pc",
    food_id: "food-jowar-bhakri",
    serving_name: "1 bhakri",
    weight_g: 60,
  },
  {
    id: "serving-bajra-bhakri-1pc",
    food_id: "food-bajra-bhakri",
    serving_name: "1 bhakri",
    weight_g: 60,
  },
  {
    id: "serving-ragi-mudde-1ball",
    food_id: "food-ragi-mudde",
    serving_name: "1 ball",
    weight_g: 150,
  },
  {
    id: "serving-thepla-1pc",
    food_id: "food-methi-thepla",
    serving_name: "1 thepla",
    weight_g: 35,
  },
  {
    id: "serving-paneer-paratha-1pc",
    food_id: "food-paneer-paratha",
    serving_name: "1 stuffed paratha",
    weight_g: 120,
  },
  {
    id: "serving-gobhi-paratha-1pc",
    food_id: "food-gobhi-paratha",
    serving_name: "1 stuffed paratha",
    weight_g: 120,
  },
  {
    id: "serving-puri-2pcs",
    food_id: "food-puri",
    serving_name: "2 puris",
    weight_g: 60,
  },
  {
    id: "serving-bhatura-1pc",
    food_id: "food-bhatura",
    serving_name: "1 bhatura",
    weight_g: 80,
  },
  {
    id: "serving-appam-1pc",
    food_id: "food-appam",
    serving_name: "1 appam",
    weight_g: 55,
  },
  {
    id: "serving-uttapam-1pc",
    food_id: "food-uttapam",
    serving_name: "1 uttapam",
    weight_g: 120,
  },
  {
    id: "serving-medu-vada-1pc",
    food_id: "food-medu-vada",
    serving_name: "1 vada",
    weight_g: 50,
  },
  {
    id: "serving-moong-chilla-1pc",
    food_id: "food-moong-dal-chilla",
    serving_name: "1 chilla",
    weight_g: 75,
  },
  {
    id: "serving-sabudana-1bowl",
    food_id: "food-sabudana-khichdi",
    serving_name: "1 katori / bowl",
    weight_g: 150,
  },
  {
    id: "serving-daliya-1bowl",
    food_id: "food-daliya-khichdi",
    serving_name: "1 bowl",
    weight_g: 200,
  },
  {
    id: "serving-semiya-1bowl",
    food_id: "food-semiya-upma",
    serving_name: "1 bowl",
    weight_g: 150,
  },
  {
    id: "serving-dhokla-2pcs",
    food_id: "food-khaman-dhokla",
    serving_name: "2 pieces",
    weight_g: 80,
  },
  {
    id: "serving-dal-makhani-1katori",
    food_id: "food-dal-makhani",
    serving_name: "1 katori",
    weight_g: 150,
  },
  {
    id: "serving-chana-dal-1katori",
    food_id: "food-chana-dal-cooked",
    serving_name: "1 katori",
    weight_g: 150,
  },
  {
    id: "serving-masoor-dal-1katori",
    food_id: "food-masoor-dal-cooked",
    serving_name: "1 katori",
    weight_g: 150,
  },
  {
    id: "serving-kadhi-1katori",
    food_id: "food-kadhi-pakora",
    serving_name: "1 katori",
    weight_g: 160,
  },
  {
    id: "serving-matar-paneer-1katori",
    food_id: "food-matar-paneer",
    serving_name: "1 katori",
    weight_g: 150,
  },
  {
    id: "serving-pbm-1katori",
    food_id: "food-paneer-butter-masala",
    serving_name: "1 katori",
    weight_g: 160,
  },
  {
    id: "serving-kadai-paneer-1katori",
    food_id: "food-kadai-paneer",
    serving_name: "1 katori",
    weight_g: 150,
  },
  {
    id: "serving-paneer-bhurji-1katori",
    food_id: "food-paneer-bhurji",
    serving_name: "1 katori",
    weight_g: 120,
  },
  {
    id: "serving-aloo-gobhi-1katori",
    food_id: "food-aloo-gobhi",
    serving_name: "1 katori",
    weight_g: 130,
  },
  {
    id: "serving-aloo-matar-1katori",
    food_id: "food-aloo-matar",
    serving_name: "1 katori",
    weight_g: 150,
  },
  {
    id: "serving-baingan-bharta-1katori",
    food_id: "food-baingan-bharta",
    serving_name: "1 katori",
    weight_g: 130,
  },
  {
    id: "serving-lauki-1katori",
    food_id: "food-lauki-sabzi",
    serving_name: "1 katori",
    weight_g: 140,
  },
  {
    id: "serving-mix-veg-1katori",
    food_id: "food-mix-veg-sabzi",
    serving_name: "1 katori",
    weight_g: 130,
  },
  {
    id: "serving-chicken-curry-1bowl",
    food_id: "food-chicken-curry-homestyle",
    serving_name: "1 bowl (2 pcs)",
    weight_g: 180,
  },
  {
    id: "serving-butter-chicken-1bowl",
    food_id: "food-butter-chicken",
    serving_name: "1 bowl",
    weight_g: 180,
  },
  {
    id: "serving-tandoori-chicken-1pc",
    food_id: "food-tandoori-chicken",
    serving_name: "1 leg / breast pc",
    weight_g: 140,
  },
  {
    id: "serving-chicken-tikka-4pcs",
    food_id: "food-chicken-tikka",
    serving_name: "4 pieces",
    weight_g: 120,
  },
  {
    id: "serving-fish-curry-1bowl",
    food_id: "food-fish-curry",
    serving_name: "1 bowl",
    weight_g: 180,
  },
  {
    id: "serving-mutton-curry-1bowl",
    food_id: "food-mutton-curry",
    serving_name: "1 bowl",
    weight_g: 180,
  },
  {
    id: "serving-egg-curry-2eggs",
    food_id: "food-egg-curry",
    serving_name: "2 eggs with gravy",
    weight_g: 200,
  },
  {
    id: "serving-egg-bhurji-2eggs",
    food_id: "food-egg-bhurji",
    serving_name: "2-egg portion",
    weight_g: 120,
  },
  {
    id: "serving-khichdi-1bowl",
    food_id: "food-moong-dal-khichdi",
    serving_name: "1 bowl",
    weight_g: 200,
  },
  {
    id: "serving-pulao-1bowl",
    food_id: "food-veg-pulao",
    serving_name: "1 bowl",
    weight_g: 180,
  },
  {
    id: "serving-lemon-rice-1bowl",
    food_id: "food-lemon-rice",
    serving_name: "1 bowl",
    weight_g: 180,
  },
  {
    id: "serving-curd-rice-1bowl",
    food_id: "food-curd-rice",
    serving_name: "1 bowl",
    weight_g: 200,
  },
  {
    id: "serving-egg-biryani-1plate",
    food_id: "food-egg-biryani",
    serving_name: "1 plate",
    weight_g: 280,
  },
  {
    id: "serving-soya-dry-50g",
    food_id: "food-soya-chunks-dry",
    serving_name: "1 cup dry",
    weight_g: 45,
  },
  {
    id: "serving-soya-boiled-1bowl",
    food_id: "food-soya-chunks-boiled",
    serving_name: "1 bowl",
    weight_g: 120,
  },
  {
    id: "serving-bhuna-chana-handful",
    food_id: "food-bhuna-chana",
    serving_name: "1 handful",
    weight_g: 30,
  },
  {
    id: "serving-kala-chana-1bowl",
    food_id: "food-kala-chana-boiled",
    serving_name: "1 katori",
    weight_g: 120,
  },
  {
    id: "serving-peanuts-handful",
    food_id: "food-roasted-peanuts",
    serving_name: "1 handful",
    weight_g: 28,
  },
  {
    id: "serving-raita-1katori",
    food_id: "food-cucumber-raita",
    serving_name: "1 katori",
    weight_g: 120,
  },
  {
    id: "serving-lassi-1glass",
    food_id: "food-sweet-lassi",
    serving_name: "1 glass",
    weight_g: 250,
  },
  {
    id: "serving-coconut-chutney-2tbsp",
    food_id: "food-coconut-chutney",
    serving_name: "2 tbsp",
    weight_g: 40,
  },
  {
    id: "serving-mint-chutney-2tbsp",
    food_id: "food-mint-chutney",
    serving_name: "2 tbsp",
    weight_g: 30,
  },
  {
    id: "serving-papad-1pc",
    food_id: "food-papad-roasted",
    serving_name: "1 papad",
    weight_g: 15,
  },
  {
    id: "serving-samosa-1pc",
    food_id: "food-samosa",
    serving_name: "1 samosa",
    weight_g: 80,
  },
  {
    id: "serving-pakora-4pcs",
    food_id: "food-onion-pakora",
    serving_name: "4 pieces",
    weight_g: 80,
  },
  {
    id: "serving-murmura-1cup",
    food_id: "food-murmura",
    serving_name: "1 cup",
    weight_g: 20,
  },
  {
    id: "serving-jaggery-1cube",
    food_id: "food-jaggery-gur",
    serving_name: "1 small piece",
    weight_g: 15,
  },
  {
    id: "serving-gulab-jamun-1pc",
    food_id: "food-gulab-jamun",
    serving_name: "1 piece",
    weight_g: 50,
  },
  {
    id: "serving-kheer-1katori",
    food_id: "food-rice-kheer",
    serving_name: "1 katori",
    weight_g: 150,
  },
  {
    id: "serving-halwa-1katori",
    food_id: "food-suji-halwa",
    serving_name: "1 katori",
    weight_g: 120,
  },
  {
    id: "serving-besan-ladoo-1pc",
    food_id: "food-besan-ladoo",
    serving_name: "1 ladoo",
    weight_g: 40,
  },
  {
    id: "serving-coconut-water-1glass",
    food_id: "food-coconut-water",
    serving_name: "1 tender coconut",
    weight_g: 250,
  },
  {
    id: "serving-nimbu-pani-1glass",
    food_id: "food-nimbu-pani-sweet",
    serving_name: "1 glass",
    weight_g: 250,
  },
];
