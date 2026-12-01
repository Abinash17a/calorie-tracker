# Calorie Tracker — App Flow & Change Log

> Living documentation of the codebase architecture, user/data flows, and verified changes.  
> **Maintenance rule:** Update this file after every code change once it is complete and verified working (lint + typecheck passing).

---

## 1. High-Level App Flow

```mermaid
flowchart TD
    Boot["App Launch (src/app/_layout.tsx)"] --> DBInit["SQLiteProvider (health.db) -> initializeDatabase()"]
    DBInit --> Pragmas["Enable WAL & Foreign Keys"]
    Pragmas --> Migrate{"PRAGMA user_version < 1?"}
    Migrate -- Yes --> V1["migrateToV1(): Create 10 tables & 6 indexes"]
    Migrate -- No --> SeedFoods
    V1 --> SeedFoods["seedFoods(): Insert 13 foods if 'food_seed_v1' not set"]
    SeedFoods --> SeedServings["seedFoodServings(): INSERT OR IGNORE 32 servings"]
    SeedServings --> IndexRoute["src/app/index.tsx -> Redirect to /onboarding"]

    IndexRoute --> Onboarding["Onboarding Screen (/onboarding)\nsrc/app/onboarding/index.tsx"]
    Onboarding -->|Save profile -> router.replace('/food')| FoodList["Food Database Screen (/food)\nsrc/app/(food)/food/index.tsx"]
    FoodList -->|Tap food item| FoodDetail["Food Details Screen (/food/[id])\nsrc/app/(food)/food/[id].tsx"]
    FoodList -->|Tap 'Open Food Diary'| Diary["Food Diary Screen (/diary)\nsrc/app/diary/index.tsx"]

    FoodDetail -->|Select serving or enter grams| Calc["calculateNutrition(): Scale per-100g macros"]
    Calc -->|Pick meal type & tap 'Add to Diary'| AddMeal["MealRepository.addMealEntry()\nSave nutrition snapshot to meal_entries"]
    AddMeal -->|Go back| FoodList

    Diary -->|useFocusEffect / Pull-to-refresh| LoadDay["MealRepository.getEntriesForDate(today)"]
    LoadDay --> GroupMeals["Group by breakfast / lunch / dinner / snack & sum totals"]
    Diary -->|Edit quantity| ScaleEntry["MealRepository.updateMealEntryQuantity()\nScale snapshots proportionally"]
    Diary -->|Delete confirmed| DeleteEntry["MealRepository.deleteMealEntry()"]
    Diary -->|Empty state 'Browse foods'| FoodList
```

---

## 2. Screen & Navigation Flow

Expo Router (`src/app/`) drives all navigation inside a root `<Stack screenOptions={{ headerShown: false }} />` wrapped in `<SQLiteProvider databaseName="health.db" onInit={initializeDatabase}>`:

1. **Entry Redirect (`/` → `/onboarding`)** — [`src/app/index.tsx`](src/app/index.tsx)
   - Immediately redirects to `/onboarding`.
2. **Food Database (`/food`)** — [`src/app/(food)/food/index.tsx`](src/app/(food)/food/index.tsx)
   - On mount, loads up to `1000` foods via `FoodRepository.searchFoods("", 1000)`.
   - Derives sorted category pills (`All`, plus unique `food.category` values).
   - Filters client-side by `search` (matches `name` or `category`) and `selectedCategory`, sorting favorites (`is_favorite`) first.
   - Displays per-100g calories and macros (`P`, `C`, `F`).
   - Tapping a food navigates to `/food/[id]`.
   - Bottom button `"Open Food Diary"` navigates to `/diary`.
3. **Food Details & Logging (`/food/[id]`)** — [`src/app/(food)/food/[id].tsx`](src/app/(food)/food/[id].tsx)
   - Reads `id` from `useLocalSearchParams`.
   - Fetches food (`FoodRepository.getById`) and serving presets (`FoodRepository.getServingsByFoodId`).
   - Defaults weight to the first serving's `weight_g` (or `100`g if none exist).
   - User can pick a serving preset, adjust by `±10g`, or type an exact gram amount (manual edits clear `selectedServing`).
   - Live-calculates total calories and macros via `calculateNutrition`.
   - User selects a `MealType` (`breakfast`, `lunch`, `dinner`, `snack`, defaulting to `breakfast`) and taps `"Add {calories} kcal to Diary"` → writes a snapshot row via `MealRepository.addMealEntry`.
   - Back button calls `router.back()` (or falls back to `router.replace("/food")` if there is no back stack).
4. **Food Diary (`/diary`)** — [`src/app/diary/index.tsx`](src/app/diary/index.tsx)
   - Reloads today's entries on focus (`useFocusEffect`) and supports pull-to-refresh (`RefreshControl`).
   - Queries local midnight-to-midnight entries via `MealRepository.getEntriesForDate()`.
   - Aggregates daily totals (calories, protein, carbs, fat) and groups items into `Breakfast`, `Lunch`, `Dinner`, and `Snacks`.
   - Supports inline quantity editing (updates `quantity_g` and proportionally scales saved snapshots via `MealRepository.updateMealEntryQuantity`) and deletion with confirmation alert (`MealRepository.deleteMealEntry`).
   - Empty state includes a `"Browse foods"` CTA to `/food`.

5. **Onboarding (`/onboarding`)** — [`src/app/onboarding/index.tsx`](src/app/onboarding/index.tsx)
   - 3-step profile setup wizard: Step 1 (optional name, age `18–100`, gender), Step 2 (height cm, current weight kg, target weight kg), Step 3 (activity level, fitness goal).
   - On completion, saves via `ProfileRepository.saveProfile` and navigates to `/food` with `router.replace("/food")`.

---

## 3. Database & Data Flow

### Initialization (`src/database/databses.ts`)
1. Configures SQLite pragmas: `PRAGMA journal_mode = WAL;` and `PRAGMA foreign_keys = ON;`.
2. Reads `PRAGMA user_version` (current `DATABASE_VERSION = 1`).
3. If `currentVersion < 1`, runs `migrateToV1(db)` in a transaction and updates `PRAGMA user_version = 1`.
4. Runs `seedFoods(db)` (guarded by `app_settings` key `"food_seed_v1"`) and `seedFoodServings(db)` (`INSERT OR IGNORE`).

### Schema (`src/database/migrations/001_initial_schema.ts`)
| Table | Purpose | Status |
| :--- | :--- | :--- |
| `foods` | Food catalog (per-100g nutrition, custom/favorite flags) | Active (`FoodRepository`, `/food`, `/food/[id]`) |
| `food_servings` | Preset serving sizes per food (`ON DELETE CASCADE`) | Active (`FoodRepository`, `/food/[id]`) |
| `meal_entries` | Logged meals storing **snapshot** nutrition values at log time | Active (`MealRepository`, `/food/[id]`, `/diary`) |
| `app_settings` | Key-value store (tracks `food_seed_v1 = "completed"`) | Active (`seedFoods`) |
| `user_profile` | User biometrics & fitness goal | Active (`ProfileRepository`, `/onboarding`) |
| `daily_goals` | Date-effective calorie/macro targets | Schema ready (not yet wired to UI) |
| `saved_meals` | Reusable meal templates | Schema ready (not yet wired to UI) |
| `saved_meal_items` | Foods + quantities inside `saved_meals` | Schema ready (not yet wired to UI) |
| `weight_logs` | Historical body weight logs | Schema ready (not yet wired to UI) |
| `water_logs` | Historical water intake logs | Schema ready (not yet wired to UI) |

### Key Data Design Decisions
- **Snapshot nutrition on `meal_entries`:** Saving `food_name_snapshot`, `calories_snapshot`, `protein_snapshot`, `carbs_snapshot`, and `fat_snapshot` keeps historical diary logs accurate even if a food is later edited or deleted (`food_id` uses `ON DELETE SET NULL`).
- **Proportional quantity editing:** `MealRepository.updateMealEntryQuantity` scales existing snapshot values by `newQuantityGrams / entry.quantity_g` instead of re-reading `foods`.

---

## 4. Folder & File Map

```text
.
├── app.json                                  # Expo config (Android package, expo-sqlite plugin, typedRoutes, reactCompiler)
├── babel.config.js                           # NativeWind JSX transform & babel preset
├── metro.config.js                           # NativeWind Metro wrapper for global.css
├── tailwind.config.js                        # Tailwind content globs & brand/app/content color tokens
├── global.css                                # Tailwind base/components/utilities directives
├── nativewind-env.d.ts                       # NativeWind TypeScript types
├── tsconfig.json                             # Strict TS + @/* path alias to ./src/*
└── src/
    ├── app/
    │   ├── _layout.tsx                       # RootLayout: SQLiteProvider + Stack navigator
    │   ├── index.tsx                         # Redirects '/' -> '/onboarding'
    │   ├── (food)/food/
    │   │   ├── index.tsx                     # Food Database search & category filter screen
    │   │   └── [id].tsx                      # Food Details, serving/gram selector, Add to Meal
    │   ├── diary/
    │   │   └── index.tsx                     # Today's Food Diary (totals, meal groups, edit/delete)
    │   └── onboarding/
    │       └── index.tsx                     # 3-step onboarding form saving to user_profile
    ├── database/
    │   ├── databses.ts                       # initializeDatabase (pragmas, version check, migrations, seeds)
    │   ├── migrations/
    │   │   └── 001_initial_schema.ts         # v1 SQLite schema & indexes
    │   ├── repositories/
    │   │   ├── food.repository.ts            # Food & serving queries/mutations
    │   │   ├── meal.repository.ts            # Meal entry CRUD & date-range queries
    │   │   └── profile.repository.ts         # UserProfile read & upsert queries
    │   └── seed/
    │       ├── foods.seed.ts                 # INITIAL_FOODS (13 foods)
    │       ├── seed-food.ts                  # Idempotent food seeder using app_settings
    │       ├── servings.seed.ts              # INITIAL_FOOD_SERVINGS (32 serving presets)
    │       └── seed-servings.ts              # Idempotent serving seeder (INSERT OR IGNORE)
    ├── features/
    │   ├── food/food.types.ts                # Food, CreateCustomFoodInput, FoodServing
    │   ├── meals/meal.types.ts               # MealType, MealEntry
    │   ├── nutrition/
    │   │   ├── nutrition.utils.ts            # calculateNutrition (per-100g scaling)
    │   │   └── goal-calculator.ts            # calculateNutritionTargets (Mifflin-St Jeor) [ready, unused in UI]
    │   └── profile/profile.types.ts          # UserProfile, Gender, ActivityLevel, FitnessGoal, NutritionTargets
    └── theme/
        └── colors.ts                         # Light & dark theme palettes (used alongside NativeWind classes)
```

---

## 5. Verified Changes Log

### Baseline (`2026-12-01`) — Core Food Database, Details & Diary MVP
Implemented on top of `5cfbde4 Initial commit`:

- **Project & Styling Setup**
  - Replaced starter template screens/components (`explore.tsx`, `app-tabs`, `themed-*`, starter assets) with domain-focused routing and NativeWind v4 (`nativewind`, `tailwindcss`, `babel.config.js`, `metro.config.js`, `global.css`, `tailwind.config.js`, `nativewind-env.d.ts`).
  - Configured `app.json` (`expo-sqlite` plugin, Android package `com.abinash.calorietracker`) and `package.json` dependencies (`expo-sqlite`, `expo-crypto`, `lucide-react-native`, `react-hook-form`, `zod`, `zustand`, `victory-native`, etc.).
- **SQLite Layer & Seed Data**
  - Added `src/database/databses.ts` and `src/database/migrations/001_initial_schema.ts` defining 10 tables and 6 indexes with WAL mode and foreign keys enabled.
  - Added seed data (`13` foods in `foods.seed.ts`, `32` serving sizes in `servings.seed.ts`) and idempotent seed runners (`seed-food.ts`, `seed-servings.ts`).
  - Built `FoodRepository` and `MealRepository` for food search/serving lookups and meal entry logging/scaling/deletion.
- **Navigation & Screens**
  - Configured `RootLayout` (`src/app/_layout.tsx`) with `SQLiteProvider` (`health.db`) and `Index` redirect (`src/app/index.tsx` → `/food`).
  - Built `/food` (`src/app/(food)/food/index.tsx`) for searching and filtering foods by category and navigating to food details or the diary.
  - Built `/food/[id]` (`src/app/(food)/food/[id].tsx`) for selecting servings or custom gram quantities, previewing live scaled nutrition, and saving meal entries.
  - Built `/diary` (`src/app/diary/index.tsx`) for viewing today's calorie/macro totals, meal-grouped entries, inline quantity updates, and entry deletion.
- **Nutrition Domain & Theme**
  - Added `calculateNutrition` (`src/features/nutrition/nutrition.utils.ts`), `calculateNutritionTargets` (`src/features/nutrition/goal-calculator.ts`), feature types (`food.types.ts`, `meal.types.ts`, `profile.types.ts`), and `src/theme/colors.ts`.

### `2026-12-01` — Fix Onboarding Module Imports
- **Files touched:** [src/app/onboarding/index.tsx](src/app/onboarding/index.tsx#L18-L23) (originally `onboarding.tsx`) and documented [src/database/repositories/profile.repository.ts](src/database/repositories/profile.repository.ts)
- **What changed:** Updated `ProfileRepository` and profile type imports from `../database/...` and `../features/...` to `../../database/...` and `../../features/...` because `src/app/onboarding/` sits two levels below `src/`.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`. Note: `ProfileRepository.saveProfile` does not yet supply `created_at` / `updated_at` in its `INSERT` statement (both are `NOT NULL` in `user_profile`).

### `2026-12-01` — Fix `/onboarding` Route Path & Typed Routes
- **Files touched:** Renamed `src/app/onboarding/onboarding.tsx` → [src/app/onboarding/index.tsx](src/app/onboarding/index.tsx) and regenerated `.expo/types/router.d.ts`; [src/app/index.tsx](src/app/index.tsx) now redirects `/` → `/onboarding`.
- **What changed:** In Expo Router, a folder route maps `index.tsx` to `/<folder>`. Having `onboarding/onboarding.tsx` exposed `/onboarding/onboarding` instead of `/onboarding`, causing `<Redirect href="/onboarding" />` in `src/app/index.tsx` to fail typed-routes validation. Renaming to `onboarding/index.tsx` and regenerating `.expo/types/router.d.ts` aligns the route with `/onboarding`.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.
