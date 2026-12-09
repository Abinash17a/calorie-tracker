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
    SeedServings --> IndexRoute["src/app/index.tsx -> Redirect to /(tabs)/index"]
    IndexRoute --> TabsRoot["(tabs) Root Navigator\nsrc/app/(tabs)/_layout.tsx"]

    TabsRoot --> HomeTab["Home Tab (/(tabs)/index)\nsrc/app/(tabs)/index.tsx"]
    HomeTab -->|No profile -> tap banner| Onboarding["Onboarding Screen (/onboarding)\nsrc/app/onboarding/index.tsx"]
    Onboarding -->|Save profile + calculateNutritionTargets()\nSave daily_goals -> router.replace('/food')| FoodList["Food Database Screen (/food)\nsrc/app/(food)/food/index.tsx"]
    HomeTab -->|Log Food / Browse Foods| FoodList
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

1. **Entry Redirect (`/` → `/(tabs)`)** — [`src/app/index.tsx`](src/app/index.tsx)
   - Redirects root `/` to `/(tabs)`.
2. **Tab Navigator (`/(tabs)/*`)** — [`src/app/(tabs)/_layout.tsx`](src/app/(tabs)/_layout.tsx)
   - Bottom tab bar with 4 tabs:
     - **Home (`/(tabs)`)** — [`src/app/(tabs)/index.tsx`](src/app/(tabs)/index.tsx): Loads today's `DailyGoal`, `MealEntry` rows, and `WaterRepository.getTotalForDate` on focus (with pull-to-refresh); renders daily calorie goal progress bar, `MacroCard` breakdowns (Protein, Carbs, Fat), [`WaterTracker`](src/components/common/WaterTracker.tsx) (+250/+500 ml quick log toward 2500 ml goal), and `MealSection` lists (`Breakfast`, `Lunch`, `Dinner`, `Snacks`) with `+ Add food` (`/food`), inline quantity editing (`MealRepository.updateMealEntryQuantity`), and entry deletion (`MealRepository.deleteMealEntry`).
     - **Diary (`/diary`)** — [`src/app/(tabs)/diary.tsx`](src/app/(tabs)/diary.tsx): Placeholder screen *(note: [`src/app/diary/index.tsx`](src/app/diary/index.tsx) also currently maps to `/diary`)*.
     - **Progress (`/progress`)** — [`src/app/(tabs)/progress.tsx`](src/app/(tabs)/progress.tsx): Tracks current vs. target weight, goal progress bar, weight logging (`WeightRepository.addWeightLog`), full weight history list (keeping multiple same-day entries with timestamps), and [`WeightTrendChart`](src/components/common/WeightTrendChart.tsx) (shows one point per day using the latest daily entry, calculates change from first to latest displayed day, period filters `7D`/`30D`/`3M`/`6M`/`ALL` rendered with `react-native-svg`).
     - **Settings (`/settings`)** — [`src/app/(tabs)/settings.tsx`](src/app/(tabs)/settings.tsx): Placeholder screen.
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
   - User selects a `MealType` (`breakfast`, `lunch`, `dinner`, `snack`, pre-selected from `mealType` route param or defaulting to `breakfast`) and taps `"Add {calories} kcal to Diary"` → writes a snapshot row via `MealRepository.addMealEntry`, shows a confirmation `Alert` (`"Added to Diary"` with `"OK"` and `"Go to Home"` actions), and updates the inline status message.
   - Back button calls `router.back()` (or falls back to `router.replace("/food")` if there is no back stack).
4. **Food Diary (`/diary`)** — [`src/app/diary/index.tsx`](src/app/diary/index.tsx)
   - Reloads today's entries on focus (`useFocusEffect`) and supports pull-to-refresh (`RefreshControl`).
   - Queries local midnight-to-midnight entries via `MealRepository.getEntriesForDate()`.
   - Aggregates daily totals (calories, protein, carbs, fat) and groups items into `Breakfast`, `Lunch`, `Dinner`, and `Snacks`.
   - Supports inline quantity editing (updates `quantity_g` and proportionally scales saved snapshots via `MealRepository.updateMealEntryQuantity`) and deletion with confirmation alert (`MealRepository.deleteMealEntry`).
   - Empty state includes a `"Browse foods"` CTA to `/food`.

5. **Onboarding (`/onboarding`)** — [`src/app/onboarding/index.tsx`](src/app/onboarding/index.tsx)
   - 3-step profile setup wizard: Step 1 (optional name, age `18–100`, gender), Step 2 (height cm, current weight kg, target weight kg), Step 3 (activity level, fitness goal).
   - On completion, saves the profile via `ProfileRepository.saveProfile`, reloads it, computes daily calorie/macro targets via `calculateNutritionTargets`, persists today's `"automatic"` targets via `DailyGoalRepository.saveGoal`, and navigates to `/food` with `router.replace("/food")`.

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
| `daily_goals` | Date-effective calorie/macro targets | Active (`DailyGoalRepository`, `/onboarding`) |
| `saved_meals` | Reusable meal templates | Schema ready (not yet wired to UI) |
| `saved_meal_items` | Foods + quantities inside `saved_meals` | Schema ready (not yet wired to UI) |
| `weight_logs` | Historical body weight logs | Active (`WeightRepository`, `/progress`, `WeightTrendChart`) |
| `water_logs` | Historical water intake logs | Active (`WaterRepository`, `WaterTracker`, `/(tabs)`) |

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
    │   ├── index.tsx                         # Redirects '/' -> '/(tabs)'
    │   ├── (tabs)/
    │   │   ├── _layout.tsx                   # Bottom tab navigator (Home, Diary, Progress, Settings)
    │   │   ├── index.tsx                     # Home tab ('/'): today's calorie/macro summary & meal logging
    │   │   ├── diary.tsx                     # Diary tab placeholder ('/diary')
    │   │   ├── progress.tsx                  # Progress tab ('/progress'): weight tracker, trend chart & history
    │   │   └── settings.tsx                  # Settings tab placeholder ('/settings')
    │   ├── (food)/food/
    │   │   ├── index.tsx                     # Food Database search & category filter screen
    │   │   └── [id].tsx                      # Food Details, serving/gram selector, Add to Meal
    │   ├── diary/
    │   │   └── index.tsx                     # Standalone Food Diary (totals, meal groups, edit/delete)
    │   └── onboarding/
    │       └── index.tsx                     # 3-step onboarding form saving to user_profile
    ├── components/
    │   └── common/
    │       ├── WaterTracker.tsx              # Daily water intake progress card (+250/+500 ml)
    │       └── WeightTrendChart.tsx          # Period-filtered SVG weight trend line chart
    ├── database/
    │   ├── databses.ts                       # initializeDatabase (pragmas, version check, migrations, seeds)
    │   ├── migrations/
    │   │   └── 001_initial_schema.ts         # v1 SQLite schema & indexes
    │   ├── repositories/
    │   │   ├── daily-goal.repository.ts      # DailyGoal upsert/lookup & getLocalDateString helper
    │   │   ├── food.repository.ts            # Food & serving queries/mutations
    │   │   ├── meal.repository.ts            # Meal entry CRUD, date-range & 7-day summary queries
    │   │   ├── profile.repository.ts         # UserProfile read & upsert queries
    │   │   ├── water.repository.ts           # WaterLog add/list/daily-total/delete queries
    │   │   └── weight.repository.ts          # WeightLog add/list/latest/delete queries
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
    │   │   └── goal-calculator.ts            # calculateNutritionTargets (Mifflin-St Jeor)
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

### `2026-12-02` — Daily Goal Repository & Onboarding Goal Persistence
- **Files touched:** [src/app/onboarding/index.tsx](src/app/onboarding/index.tsx#L24-L28), [src/database/repositories/daily-goal.repository.ts](src/database/repositories/daily-goal.repository.ts), [src/database/repositories/profile.repository.ts](src/database/repositories/profile.repository.ts)
- **What changed:**
  - Fixed relative imports in `src/app/onboarding/index.tsx` (`../../database/repositories/daily-goal.repository` and `../../features/nutrition/goal-calculator`).
  - Implemented `DailyGoalRepository` (`saveGoal`, `getGoalForDate`) and `getLocalDateString` in `daily-goal.repository.ts`, upserting `daily_goals` on `effective_date`.
  - Updated `ProfileRepository.saveProfile` (`created_at` / `updated_at` now populated with `CURRENT_TIMESTAMP`).
  - Onboarding completion now saves the user profile, computes daily nutrition targets via `calculateNutritionTargets`, and persists today's `"automatic"` goal before redirecting to `/food`.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.

### `2026-12-02` — Fix `(tabs)` Redirect & Implement Home Tab
- **Files touched:** [src/app/index.tsx](src/app/index.tsx), [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx), supporting repository additions ([meal.repository.ts](src/database/repositories/meal.repository.ts), [weight.repository.ts](src/database/repositories/weight.repository.ts)).
- **What changed:**
  - Updated `src/app/index.tsx` from `<Redirect href="/tabs" />` to `<Redirect href="/(tabs)/index" />` because Expo Router route groups `(tabs)` omit the parentheses only in non-conflicting URLs, and `/tabs` does not exist; `/(tabs)/index` matches the generated typed route for `(tabs)/index.tsx`.
  - Implemented `HomeScreen` in `src/app/(tabs)/index.tsx` showing today's consumed/remaining calories, macro totals, a profile setup banner to `/onboarding` when no profile exists, and quick actions to `/food`.
  - Documented placeholder tab screens `diary.tsx`, `progress.tsx`, and `settings.tsx` under `src/app/(tabs)/`.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`. Note: `src/app/diary/index.tsx` and `src/app/(tabs)/diary.tsx` currently both map to `/diary`.

### `2026-12-03` — Fix JSX Ternary Syntax in Home Dashboard (`src/app/(tabs)/index.tsx`)
- **Files touched:** [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx#L266-L280)
- **What changed:** Removed stray curly braces `{ ... }` wrapping `mealEntries.map(...)` inside the `MealSection` ternary expression (which TypeScript parsed as an object literal instead of a `ReactNode` array). Documented the updated `HomeScreen` dashboard (`ProgressBar`, `MacroCard`, `MealSection`, `MealEntryRow` with inline edit/delete and pull-to-refresh).
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.

### `2026-12-03` — Add `SafeAreaView` to Home Dashboard (`src/app/(tabs)/index.tsx`)
- **Files touched:** [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx#L14-L15)
- **What changed:** Wrapped both the loading view and main `ScrollView` in `SafeAreaView` from `react-native-safe-area-context` with `edges={["top"]}` so content respects the status bar/notch without adding extra padding above the bottom tab bar.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.

### `2026-12-03` — Add Confirmation Alert on Food Log (`src/app/(food)/food/[id].tsx`)
- **Files touched:** [src/app/(food)/food/[id].tsx](src/app/(food)/food/[id].tsx#L168-L214)
- **What changed:** Added `Alert.alert` feedback inside `handleAddToMeal`: shows `"Added to Diary"` with the food name, gram weight, calories, and meal name (`"OK"` to stay or `"Go to Home"` to navigate to `/(tabs)`), plus an error alert if saving fails.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.

### `2026-12-04` — Remove Deprecated `newArchEnabled` Flag (`app.json`)
- **Files touched:** [app.json](app.json#L1-L10)
- **What changed:** Removed `"newArchEnabled": true` from `expo` config because Expo SDK 58 (`@expo/config-types`) no longer allows `newArchEnabled` (New Architecture is always enabled by default).
- **Verification:** `app.json` updated cleanly; `npx tsc --noEmit` reported an unrelated pre-existing type error in `src/components/common/WeightTrendChart.tsx(127,45)`.

### `2026-12-09` — Replace `victory-native` + `react-native-skia` with `react-native-svg`
- **Files touched:** [src/components/common/WeightTrendChart.tsx](src/components/common/WeightTrendChart.tsx), [package.json](package.json), [package-lock.json](package-lock.json), [metro.config.js](metro.config.js)
- **What changed:**
  - Rewrote `WeightTrendChart` using `react-native-svg` (`Svg`, `Defs`, `LinearGradient`, `Path`, `Polyline`, `Line`, `Circle`, `Text`) with dashed horizontal gridlines, Y-axis kg labels, area gradient fill, and `Pressable` period tabs (`7D`, `30D`, `3M`, `6M`, `ALL`).
  - Uninstalled `victory-native` and `react-native-skia` and removed the `experimentalImportSupport: false` Skia workaround from `metro.config.js` so the app runs directly in Expo Go without requiring custom native Skia/C++ builds.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.

### `2026-12-09` — Daily Deduplication in Weight Trend Chart & Timestamped Weight History
- **Files touched:** [src/components/common/WeightTrendChart.tsx](src/components/common/WeightTrendChart.tsx), [src/app/(tabs)/progress.tsx](src/app/(tabs)/progress.tsx), [src/database/repositories/weight.repository.ts](src/database/repositories/weight.repository.ts)
- **What changed:**
  - Updated `WeightTrendChart` to group filtered logs by local calendar day (`getLocalDateString`) and keep only the latest weight recorded per day (with `created_at` tie-breaker). Weight change (`weightChange`) is calculated between the first and latest displayed daily measurements.
  - Preserved all individual entries (including multiple check-ins on the same day) in `ProgressScreen`'s Weight History list, adding recorded time alongside the date (`formatTime`) and deterministic `logged_at DESC, created_at DESC` ordering in `WeightRepository`.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.

### `2026-12-09` — Fix Duplicate State Setters & Document Water Tracking (`src/app/(tabs)/index.tsx`)
- **Files touched:** [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx#L317-L320), plus documented [WaterTracker.tsx](src/components/common/WaterTracker.tsx) and [water.repository.ts](src/database/repositories/water.repository.ts)
- **What changed:** Removed duplicated `setGoal` / `setEntries` / `setWaterTotal` calls in `loadDashboard` where a copy referenced non-existent `mealEntries` instead of `dailyEntries`.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.
