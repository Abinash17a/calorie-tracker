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
];
