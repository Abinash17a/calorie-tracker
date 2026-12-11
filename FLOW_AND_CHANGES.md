# Calorie Tracker — App Flow & Change Log

> Living documentation of the codebase architecture, user/data flows, and verified changes.  
> **Maintenance rule:** Update this file after every code change once it is complete and verified working (lint + typecheck passing).  
> **Production roadmap:** See [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md) for remaining production-readiness items.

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
    SeedServings --> IndexRoute{"src/app/index.tsx\nProfileRepository.getProfile()?"}
    IndexRoute -- No profile --> Onboarding["Onboarding Screen (/onboarding)\nsrc/app/onboarding/index.tsx"]
    IndexRoute -- Profile exists --> TabsRoot["(tabs) Root Navigator\nsrc/app/(tabs)/_layout.tsx"]

    TabsRoot --> HomeTab["Home Tab (/(tabs))\nsrc/app/(tabs)/index.tsx"]
    HomeTab -->|No goal -> 'Set up profile'| Onboarding
    Onboarding -->|Upsert profile + calculateNutritionTargets()\nSave daily_goals -> router.replace('/(tabs)')| TabsRoot
    TabsRoot --> HomeTab
    HomeTab -->|Log Food / Browse Foods| FoodList["Food Database Screen (/food)\nsrc/app/(food)/food/index.tsx"]
    FoodList -->|Tap food item| FoodDetail["Food Details Screen (/food/[id])\nsrc/app/(food)/food/[id].tsx"]
    FoodList -->|Tap 'Open Food Diary'| Diary["Food Diary Screen (/diary)\nsrc/app/(tabs)/diary.tsx"]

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

1. **Entry Gate (`/`)** — [`src/app/index.tsx`](src/app/index.tsx)
   - Checks `ProfileRepository.getProfile()` on mount: redirects first-time users (no profile) to `/onboarding`, and returning users to `/(tabs)`.
2. **Tab Navigator (`/(tabs)/*`)** — [`src/app/(tabs)/_layout.tsx`](src/app/(tabs)/_layout.tsx)
   - Bottom tab bar with 4 tabs:
     - **Home (`/(tabs)`)** — [`src/app/(tabs)/index.tsx`](src/app/(tabs)/index.tsx): Loads today's `DailyGoal`, `MealEntry` rows, `WaterRepository` logs/total, and `SettingsRepository.getWaterGoal()` on focus (with pull-to-refresh); renders daily calorie goal progress bar (or `"Set up profile"` CTA to `/onboarding`), `MacroCard` breakdowns, [`WaterTracker`](src/components/common/WaterTracker.tsx) (+250/+500 ml, custom ml, delete, editable goal), and `MealSection` lists (`Breakfast`, `Lunch`, `Dinner`, `Snacks`) with `+ Add food` (`/food`), inline quantity editing, and entry deletion.
     - **Diary (`/diary`)** — [`src/app/(tabs)/diary.tsx`](src/app/(tabs)/diary.tsx): Multi-day journal with prev/next date navigation, daily goal progress bar, macro summary, and meal-grouped inline edit/delete + `+ Add food` with `mealType`.
     - **Progress (`/progress`)** — [`src/app/(tabs)/progress.tsx`](src/app/(tabs)/progress.tsx): Tracks current vs. target weight, goal progress bar, weight logging (`WeightRepository.addWeightLog`), full weight history list (keeping multiple same-day entries with timestamps), and [`WeightTrendChart`](src/components/common/WeightTrendChart.tsx) (shows one point per day using the latest daily entry, calculates change from first to latest displayed day, period filters `7D`/`30D`/`3M`/`6M`/`ALL` rendered with `react-native-svg`).
     - **Settings (`/settings`)** — [`src/app/(tabs)/settings.tsx`](src/app/(tabs)/settings.tsx): Profile summary + `"Edit Profile"` (`/onboarding`), editable daily calorie/macro targets (`manual` vs `Reset to Auto`), daily water goal presets/input (`SettingsRepository`), backup status + `"Back Up Now"` + `"Restore"` (`expo-document-picker` + `restoreBackupFromUri`) + Android SAF folder picker, data reset (`clearUserData`), and app info/disclaimer.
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
   - Loads any existing profile on mount to prefill fields and reuses its `id` on save (`ON CONFLICT(id) DO UPDATE`) instead of creating duplicate rows.
   - On completion, saves the profile via `ProfileRepository.saveProfile`, computes daily calorie/macro targets via `calculateNutritionTargets`, persists today's `"automatic"` targets via `DailyGoalRepository.saveGoal`, and navigates to `/(tabs)` with `router.replace("/(tabs)")`.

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
| `app_settings` | Key-value store (`food_seed_v1`, `water_daily_goal_ml`, `last_backup_at`, `backup_saf_directory_uri`) | Active (`seedFoods`, `SettingsRepository`, `backup.service`) |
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
├── app.json                                  # Expo config (iOS bundleId, Android package, splash #F7F8F5, expo-sqlite)
├── eas.json                                  # EAS Build profiles (development, preview APK, production)
├── PRIVACY_POLICY.md                         # Offline-first local SQLite privacy policy & disclaimer
├── babel.config.js                           # NativeWind JSX transform & babel preset
├── eslint.config.js                          # Expo flat ESLint config (`npx expo lint`)
├── metro.config.js                           # NativeWind Metro wrapper for global.css
├── tailwind.config.js                        # Tailwind content globs & brand/app/content color tokens
├── global.css                                # Tailwind base/components/utilities directives
├── jest.config.js                            # Jest Expo preset & @/* moduleNameMapper
├── nativewind-env.d.ts                       # NativeWind TypeScript types
├── tsconfig.json                             # Strict TS + @/* path alias to ./src/*
└── src/
    ├── app/
    │   ├── _layout.tsx                       # RootLayout: SQLiteProvider + Stack navigator
    │   ├── index.tsx                         # Redirects '/' -> '/(tabs)' or '/onboarding'
    │   ├── guide.tsx                         # Post-onboarding Quick Tour & tab guide screen
    │   ├── (tabs)/
    │   │   ├── _layout.tsx                   # Bottom tab navigator (Home, Diary, Progress, Settings)
    │   │   ├── index.tsx                     # Home tab ('/'): today's calorie/macro summary & meal logging
    │   │   ├── diary.tsx                     # Diary tab ('/diary'): multi-day journal & meal CRUD
    │   │   ├── progress.tsx                  # Progress tab ('/progress'): weight tracker, trend chart & history
    │   │   └── settings.tsx                  # Settings tab ('/settings'): profile, goals, water, backups & reset
    │   ├── (food)/
    │   │   ├── saved-meals.tsx               # Saved Meals builder & 1-tap diary logger
    │   │   └── food/
    │   │       ├── index.tsx                 # Food Database search, favorites & category filter
    │   │       ├── create.tsx                # Create Custom Food form (+ optional serving)
    │   │       └── [id].tsx                  # Food Details, favorite/serving CRUD, Add to Meal
    │   └── onboarding/
    │       └── index.tsx                     # 3-step onboarding form saving to user_profile
    ├── components/
    │   └── common/
    │       ├── AppErrorBoundary.tsx          # Global React ErrorBoundary with recovery reload action
    │       ├── AutoBackupManager.tsx         # Foreground/startup 15-day SQLite auto-backup trigger
    │       ├── MealEntryRow.tsx              # Shared inline-editable/deletable meal entry row
    │       ├── MealIconBadge.tsx             # Semantic meal-time icon badges (Breakfast/Lunch/Dinner/Snack)
    │       ├── SaveMealModal.tsx             # Cross-platform modal to name & save a meal template
    │       ├── StepsTracker.tsx              # Daily steps tracker (expo-sensors pedometer + quick-add)
    │       ├── WaterTracker.tsx              # Daily water intake progress card (+250/+500 ml)
    │       └── WeightTrendChart.tsx          # Period-filtered SVG weight trend line chart
    ├── database/
    │   ├── database.ts                       # initializeDatabase (pragmas, version check, migrations, seeds)
    │   ├── backup/
    │   │   └── backup.service.ts             # WAL-safe backupDatabaseAsync, integrity check, 3-file rotation, SAF mirror
    │   ├── migrations/
    │   │   ├── 001_initial_schema.ts         # v1 SQLite schema & indexes
    │   │   └── 002_steps_logs.ts             # v2 SQLite migration adding step_logs table & index
    │   ├── repositories/
    │   │   ├── daily-goal.repository.ts      # DailyGoal upsert/lookup & getLocalDateString helper
    │   │   ├── food.repository.ts            # Food & serving queries/mutations
    │   │   ├── meal.repository.ts            # Meal entry CRUD, date-range & 7-day summary queries
    │   │   ├── profile.repository.ts         # UserProfile read & upsert queries
    │   │   ├── saved-meal.repository.ts      # SavedMeal CRUD & 1-tap diary logging
    │   │   ├── settings.repository.ts        # App settings (water/steps goals, theme, reminders, backups)
    │   │   ├── steps.repository.ts           # StepLog add/list/daily-total/delete queries
    │   │   ├── water.repository.ts           # WaterLog add/list/daily-total/delete queries
    │   │   └── weight.repository.ts          # WeightLog add/list/latest/delete queries
    │   └── seed/
    │       ├── foods.seed.ts                 # INITIAL_FOODS (125 IFCT/USDA verified foods)
    │       ├── seed-food.ts                  # Idempotent food seeder (`food_seed_v4`)
    │       ├── servings.seed.ts              # INITIAL_FOOD_SERVINGS presets
    │       └── seed-servings.ts              # Idempotent serving seeder (INSERT OR IGNORE)
    ├── features/
    │   ├── food/food.types.ts                # Food, CreateCustomFoodInput, FoodServing
    │   ├── meals/
    │   │   ├── meal.types.ts                 # MealType, MealEntry
    │   │   └── saved-meal.types.ts           # SavedMeal, SavedMealItemDetail, SavedMealWithItems
    │   ├── notifications/
    │   │   └── reminders.service.ts          # Local daily meal & water notification scheduler
    │   ├── nutrition/
    │   │   ├── bmi.utils.ts                  # calculateBmi, getBmiAssessment, getHealthyWeightRangeKg
    │   │   ├── nutrition.utils.ts            # calculateNutrition (per-100g scaling)
    │   │   ├── steps.utils.ts                # estimateWalkingCalories (weight-scaled kcal/step)
    │   │   └── goal-calculator.ts            # calculateNutritionTargets (Mifflin-St Jeor)
    │   └── profile/profile.types.ts          # UserProfile, Gender, ActivityLevel, FitnessGoal, NutritionTargets
    ├── theme/
    │   ├── colors.ts                         # Light & dark theme palettes
    │   └── ThemeProvider.tsx                 # Persisted System/Light/Dark theme provider + useAppTheme
    └── utils/
        └── haptics.ts                        # Safe expo-haptics wrappers (light, success, selection)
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

### `2026-12-11` — First-Launch Onboarding Gate & Onboarding Profile Upsert
- **Files touched:** [src/app/index.tsx](src/app/index.tsx), [src/app/onboarding/index.tsx](src/app/onboarding/index.tsx), [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx#L569-L583), [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)
- **What changed:**
  - Updated `src/app/index.tsx` to check `ProfileRepository.getProfile()` on startup and redirect users with no profile to `/onboarding`, or existing users to `/(tabs)`.
  - Added a `"Set up profile"` CTA button in `HomeScreen` when no daily nutrition goal is found.
  - Updated `OnboardingScreen` to load and prefill any existing profile on mount, reuse its `id` on `saveProfile` so edits upsert instead of inserting duplicate rows, and navigate to `/(tabs)` via `router.replace("/(tabs)")` after saving.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.

### `2026-12-11` — 15-Day Automatic Local SQLite Backup Service
- **Files touched:** [src/database/backup/backup.service.ts](src/database/backup/backup.service.ts), [src/components/common/AutoBackupManager.tsx](src/components/common/AutoBackupManager.tsx), [src/database/repositories/settings.repository.ts](src/database/repositories/settings.repository.ts), [src/app/_layout.tsx](src/app/_layout.tsx)
- **What changed:**
  - Added `backup.service.ts` (`runAutoBackupIfDue`, `createBackup`, `isBackupDue`, `listBackups`, `pickAndroidBackupDirectory`) using `expo-sqlite`'s `backupDatabaseAsync` into a staged `.tmp` file, `PRAGMA integrity_check` verification, atomic move into `Paths.document/backups`, 3-backup rotation (`MAX_BACKUPS = 3`), and optional Android SAF mirroring (`backup_saf_directory_uri`).
  - Added `last_backup_at` and `backup_saf_directory_uri` helpers to `SettingsRepository`.
  - Mounted `AutoBackupManager` inside `SQLiteProvider` in `RootLayout` to check every 15 days on app mount and foreground (`AppState` → `"active"`).
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.

### `2026-12-11` — Build Settings Tab & Restore/Reset Flows
- **Files touched:** [src/app/(tabs)/settings.tsx](src/app/(tabs)/settings.tsx), [src/database/backup/backup.service.ts](src/database/backup/backup.service.ts), [src/database/databses.ts](src/database/databses.ts), [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)
- **What changed:**
  - Exported `DATABASE_VERSION` from `databses.ts` and added `restoreBackupFromUri` (validates `PRAGMA integrity_check`, `user_version`, and core tables, creates a pre-restore safety backup, and restores via `backupDatabaseAsync`) and `clearUserData` to `backup.service.ts`.
  - Built `SettingsScreen` with profile summary + `"Edit Profile"`, manual/automatic nutrition target editing, water goal presets/custom input, backup status + `"Back Up Now"` + `"Restore"` (`expo-document-picker`) + Android SAF folder picker, data clear/reset actions, and version/nutrition disclaimer.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.

### `2026-12-11` — Add Update Confirmation Alerts in Settings (`src/app/(tabs)/settings.tsx`)
- **Files touched:** [src/app/(tabs)/settings.tsx](src/app/(tabs)/settings.tsx#L158-L295)
- **What changed:** Added confirmation `Alert.alert` dialogs before applying updates in `SettingsScreen` (manual nutrition targets, automatic target reset, daily water goal, and clearing the external backup folder), explicitly listing the exact values being updated.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.

### `2026-12-11` — Fix Expo Go Backup Path Encoding in `backup.service.ts`
- **Files touched:** [src/database/backup/backup.service.ts](src/database/backup/backup.service.ts#L150-L250)
- **What changed:** Replaced `uriToFsPath` (`decodeURI`, which left `%40` / `%2F` encoded in Expo Go document paths) with `expo-sqlite` default-directory staging (`openDatabaseAsync` → `backupDatabaseAsync` → `PRAGMA integrity_check` → `serializeAsync` → `deleteDatabaseAsync`) and `File.write` + `File.move` inside `Paths.document/backups`. Also updated `restoreBackupFromUri` to load picked files via `File.bytes()` + `deserializeDatabaseAsync` so neither backup nor restore depends on `file://` path decoding.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`.

### `2026-12-11` — Add Unit & SQLite Repository Integration Test Suite
- **Files touched:** [jest.config.js](jest.config.js), [package.json](package.json), [package-lock.json](package-lock.json), [src/database/__tests__/test-db.ts](src/database/__tests__/test-db.ts), [nutrition.utils.test.ts](src/features/nutrition/__tests__/nutrition.utils.test.ts), [goal-calculator.test.ts](src/features/nutrition/__tests__/goal-calculator.test.ts), [date-utils.test.ts](src/database/repositories/__tests__/date-utils.test.ts), [meal.repository.test.ts](src/database/repositories/__tests__/meal.repository.test.ts), [daily-goal.repository.test.ts](src/database/repositories/__tests__/daily-goal.repository.test.ts), [weight.repository.test.ts](src/database/repositories/__tests__/weight.repository.test.ts), [water.repository.test.ts](src/database/repositories/__tests__/water.repository.test.ts), [settings.repository.test.ts](src/database/repositories/__tests__/settings.repository.test.ts), [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)
- **What changed:**
  - Installed `jest-expo`, `jest`, and `@types/jest`, configured `jest.config.js` and `npm test`, and built an in-memory SQLite test harness (`test-db.ts`) powered by Node 22's `node:sqlite` + `migrateToV1`.
  - Added 8 test suites (18 tests) covering `calculateNutrition`, `calculateNutritionTargets`, `getLocalDateString`, and real SQLite CRUD/constraint tests for `MealRepository`, `DailyGoalRepository`, `WeightRepository`, `WaterRepository`, `SettingsRepository`, and `ProfileRepository`.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`; `npm test` passed (`Test Suites: 8 passed, 8 total`, `Tests: 18 passed, 18 total`).

### `2026-12-11` — Production Cleanup (Routing, Shared Meal Row, Weight Delete, ErrorBoundary & Logs)
- **Files touched:** [src/app/_layout.tsx](src/app/_layout.tsx), [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx), [src/app/(tabs)/diary.tsx](src/app/(tabs)/diary.tsx), [src/app/(tabs)/progress.tsx](src/app/(tabs)/progress.tsx), [src/app/(food)/food/index.tsx](src/app/(food)/food/index.tsx), [src/components/common/AppErrorBoundary.tsx](src/components/common/AppErrorBoundary.tsx), [src/components/common/MealEntryRow.tsx](src/components/common/MealEntryRow.tsx), [src/database/databses.ts](src/database/databses.ts), [src/database/seed/seed-food.ts](src/database/seed/seed-food.ts), [src/database/seed/seed-servings.ts](src/database/seed/seed-servings.ts), [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)
- **What changed:**
  - Removed duplicate legacy `src/app/diary/index.tsx` and unused empty `src/app/meals/` directory so `src/app/(tabs)/diary.tsx` is the sole `/diary` route.
  - Extracted shared `MealEntryRow` into `src/components/common/MealEntryRow.tsx` (resetting `quantity` to `String(entry.quantity_g)` on edit/cancel) and updated Home's `+ Add food` button to pass `{ pathname: "/food", params: { mealType: meal.type } }`.
  - Wired `WeightRepository.deleteWeightLog` with a confirmation `Alert.alert` in `ProgressScreen` (`src/app/(tabs)/progress.tsx`) so users can delete weight check-in entries.
  - Added `AppErrorBoundary` (`src/components/common/AppErrorBoundary.tsx`) wrapping `SQLiteProvider` in `RootLayout` (`src/app/_layout.tsx`) and removed verbose debug `console.log` calls in DB init, seeders, and the food screen.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`; `npm test` passed (`Test Suites: 8 passed, 8 total`, `Tests: 18 passed, 18 total`).

### `2026-12-11` — Custom Foods, Servings, Favorites, Expanded Catalog & Saved Meals
- **Files touched:** [src/database/repositories/food.repository.ts](src/database/repositories/food.repository.ts), [src/database/repositories/saved-meal.repository.ts](src/database/repositories/saved-meal.repository.ts), [src/features/meals/saved-meal.types.ts](src/features/meals/saved-meal.types.ts), [src/database/seed/foods.seed.ts](src/database/seed/foods.seed.ts), [src/database/seed/servings.seed.ts](src/database/seed/servings.seed.ts), [src/database/seed/seed-food.ts](src/database/seed/seed-food.ts), [src/app/(food)/food/index.tsx](src/app/(food)/food/index.tsx), [src/app/(food)/food/create.tsx](src/app/(food)/food/create.tsx), [src/app/(food)/food/[id].tsx](src/app/(food)/food/[id].tsx), [src/app/(food)/saved-meals.tsx](src/app/(food)/saved-meals.tsx), [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx), [src/database/repositories/__tests__/food.repository.test.ts](src/database/repositories/__tests__/food.repository.test.ts), [src/database/repositories/__tests__/saved-meal.repository.test.ts](src/database/repositories/__tests__/saved-meal.repository.test.ts), [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)
- **What changed:**
  - Added `FoodRepository.toggleFavorite` and expanded `foods.seed.ts` + `servings.seed.ts` to 41 verified everyday staples (`food_seed_v2`, `data_source = "usda-fdc"`, preserving custom foods and `is_favorite` flags on upgrade).
  - Created `src/app/(food)/food/create.tsx` for custom food creation (with optional default serving) and wired `Favorites` filtering, inline heart toggling, custom food deletion, and `+ Add Serving` / delete serving into `src/app/(food)/food/index.tsx` and `[id].tsx`.
  - Built `SavedMealRepository` (`createSavedMeal`, `getAllSavedMeals`, `logSavedMealToDiary`, `deleteSavedMeal`) and `src/app/(food)/saved-meals.tsx` with a meal builder and 1-tap diary logging, plus a `"Saved meals"` shortcut on Home and Food Database.
  - Added integration tests for `FoodRepository` and `SavedMealRepository`.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`; `npm test` passed (`Test Suites: 10 passed, 10 total`, `Tests: 22 passed, 22 total`).

### `2026-12-11` — Indian Standards Food Catalog, Frequency-First Sorting & Inline Custom Food Deletion
- **Files touched:** [src/database/seed/foods.seed.ts](src/database/seed/foods.seed.ts), [src/database/seed/servings.seed.ts](src/database/seed/servings.seed.ts), [src/database/seed/seed-food.ts](src/database/seed/seed-food.ts), [src/features/food/food.types.ts](src/features/food/food.types.ts), [src/database/repositories/food.repository.ts](src/database/repositories/food.repository.ts), [src/app/(food)/food/index.tsx](src/app/(food)/food/index.tsx), [src/database/repositories/__tests__/food.repository.test.ts](src/database/repositories/__tests__/food.repository.test.ts)
- **What changed:**
  - Added 22 Indian standard foods (`Indian Staples`, `Dal & Curries`, `Oils & Fats`, `Dairy`, `Snacks`, `Pulses`, `Beverages`) with IFCT/ICMR-NIN home-cooked nutrition values and Indian serving presets (`1 phulka`, `1 katori`, `1 paratha`, `1 dosa`, `1 glass`, etc.) in `foods.seed.ts` and `servings.seed.ts`, bumping `seed-food.ts` to `food_seed_v3` (`ifct-usda`).
  - Updated `FoodRepository.searchFoods` to join `meal_entries` log counts (`log_count`) and sort frequently logged foods first, followed by favorites, most recently logged, and alphabetical order.
  - Updated `src/app/(food)/food/index.tsx` with `Frequent` and `Custom` filter chips, `Xx` frequency badges, frequency-first sorting, and direct `Trash2` custom food deletion with confirmation `Alert.alert`.
  - Updated `food.repository.test.ts` to verify the 63-item Indian + USDA catalog and frequency-first ordering.
- **Verification:** `npx tsc --noEmit` passed with exit code `0`; `npm test` passed (`Test Suites: 10 passed, 10 total`, `Tests: 23 passed, 23 total`).

### `2026-12-11` — Rename `database.ts` & Configure Expo ESLint
- **Files touched:** [src/database/database.ts](src/database/database.ts), [src/app/_layout.tsx](src/app/_layout.tsx), [src/database/backup/backup.service.ts](src/database/backup/backup.service.ts), [eslint.config.js](eslint.config.js), [package.json](package.json), [package-lock.json](package-lock.json), [src/app/(food)/food/[id].tsx](src/app/(food)/food/[id].tsx), [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx), [src/app/onboarding/index.tsx](src/app/onboarding/index.tsx), [src/components/common/WaterTracker.tsx](src/components/common/WaterTracker.tsx), [src/database/__tests__/test-db.ts](src/database/__tests__/test-db.ts), [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)
- **What changed:**
  - Renamed `src/database/databses.ts` → `src/database/database.ts` and updated imports in `src/app/_layout.tsx` and `src/database/backup/backup.service.ts`.
  - Installed `eslint` + `eslint-config-expo` via `npx expo install`, added `eslint.config.js`, and resolved all lint errors/warnings (`react-hooks/set-state-in-effect`, `react/no-unescaped-entities`, unused `COLORS`, and test `require()` overrides).
- **Verification:** `npx expo lint` passed with exit code `0` (0 errors, 0 warnings); `npx tsc --noEmit` passed with exit code `0`; `npm test` passed (`Test Suites: 10 passed, 10 total`, `Tests: 23 passed, 23 total`).

### `2026-12-11` — Prune Dependencies, Clean `app.json`, Add `eas.json` & `PRIVACY_POLICY.md`
- **Files touched:** [package.json](package.json), [package-lock.json](package-lock.json), [app.json](app.json), [eas.json](eas.json), [PRIVACY_POLICY.md](PRIVACY_POLICY.md), [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)
- **What changed:**
  - Uninstalled 11 unused packages (`@expo/ui`, `@hookform/resolvers`, `expo-glass-effect`, `expo-notifications`, `expo-web-browser`, `react-hook-form`, `zod`, `zustand`, `expo-symbols`, `expo-device`, `expo-image`) while keeping `expo-document-picker` for Settings Restore.
  - Updated `app.json` (splash `#F7F8F5`, adaptive icon `#E8F2EC`, removed `web`, added `ios.bundleIdentifier`).
  - Added `eas.json` (`development`, `preview`, `production` profiles) and `PRIVACY_POLICY.md` for store submission.
- **Verification:** `npx expo lint` passed with exit code `0` (0 errors, 0 warnings); `npx tsc --noEmit` passed with exit code `0`; `npm test` passed (`Test Suites: 10 passed, 10 total`, `Tests: 23 passed, 23 total`).

### `2026-12-11` — Expo Doctor Fixes (`app.json` & SDK 58 Patch Alignment)
- **Files touched:** [app.json](app.json), [package.json](package.json), [package-lock.json](package-lock.json)
- **What changed:** Removed deprecated `"newArchEnabled": true` from `app.json` and ran `npx expo install --fix` to align 14 Expo/React Native packages to SDK 58's expected patch/minor versions.
- **Verification:** `npx expo-doctor` passed (`20/20 checks passed`); `npx expo lint` passed (exit code `0`); `npx tsc --noEmit` passed (exit code `0`); `npm test` passed (`Test Suites: 10 passed, 10 total`, `Tests: 23 passed, 23 total`).

### `2026-12-11` — UI Polish (`SafeAreaView` on Food Details & `Droplets` Icon in Water Tracker)
- **Files touched:** [src/app/(food)/food/[id].tsx](src/app/(food)/food/[id].tsx), [src/components/common/WaterTracker.tsx](src/components/common/WaterTracker.tsx)
- **What changed:**
  - Wrapped loading, error, and main views in `FoodDetailsScreen` (`src/app/(food)/food/[id].tsx`) with `SafeAreaView` from `react-native-safe-area-context`.
  - Replaced the raw `💧` emoji in `WaterTracker.tsx` with a `Droplets` icon (`lucide-react-native`) inside a `#EBF3FA` rounded badge.
- **Verification:** `npx expo lint` passed (exit code `0`, 0 errors, 0 warnings); `npx tsc --noEmit` passed (exit code `0`); `npm test` passed (`Test Suites: 10 passed, 10 total`, `Tests: 23 passed, 23 total`).

### `2026-12-11` — Save as Meal, Copy Yesterday, Haptics, Dark Mode & Daily Reminders
- **Files touched:** [package.json](package.json), [package-lock.json](package-lock.json), [src/theme/colors.ts](src/theme/colors.ts), [src/theme/ThemeProvider.tsx](src/theme/ThemeProvider.tsx), [src/utils/haptics.ts](src/utils/haptics.ts), [src/features/notifications/reminders.service.ts](src/features/notifications/reminders.service.ts), [src/database/repositories/settings.repository.ts](src/database/repositories/settings.repository.ts), [src/database/repositories/meal.repository.ts](src/database/repositories/meal.repository.ts), [src/components/common/SaveMealModal.tsx](src/components/common/SaveMealModal.tsx), [src/components/common/MealEntryRow.tsx](src/components/common/MealEntryRow.tsx), [src/components/common/WaterTracker.tsx](src/components/common/WaterTracker.tsx), [src/app/_layout.tsx](src/app/_layout.tsx), [src/app/(tabs)/_layout.tsx](src/app/(tabs)/_layout.tsx), [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx), [src/app/(tabs)/diary.tsx](src/app/(tabs)/diary.tsx), [src/app/(tabs)/progress.tsx](src/app/(tabs)/progress.tsx), [src/app/(tabs)/settings.tsx](src/app/(tabs)/settings.tsx), [src/app/(food)/food/index.tsx](src/app/(food)/food/index.tsx), [src/app/(food)/food/[id].tsx](src/app/(food)/food/[id].tsx), [src/app/(food)/food/create.tsx](src/app/(food)/food/create.tsx), [src/app/(food)/saved-meals.tsx](src/app/(food)/saved-meals.tsx), [src/database/repositories/__tests__/meal.repository.test.ts](src/database/repositories/__tests__/meal.repository.test.ts), [src/database/repositories/__tests__/settings.repository.test.ts](src/database/repositories/__tests__/settings.repository.test.ts)
- **What changed:**
  - Installed `expo-haptics` and `expo-notifications` via `npx expo install`.
  - Added `MealRepository.copyMealSlotFromDate`, `SaveMealModal`, `"Save meal"` on populated meal cards, and `"Copy yesterday"` / `"Copy previous day"` on empty meal slots in Home (`index.tsx`) and Diary (`diary.tsx`).
  - Added `src/utils/haptics.ts` and wired light/success/selection haptics into water logging, favorite toggling, food/meal logging, copying meals, theme switching, and reminder toggles.
  - Built `ThemeProvider.tsx` (persisting `system`/`light`/`dark` in `SettingsRepository`, syncing NativeWind `setColorScheme` and `StatusBar`), styled screens with `dark:` classes + `palette`, and added the **Appearance** selector in Settings.
  - Built `reminders.service.ts` scheduling daily local notifications for meals (9:00 AM, 1:30 PM, 8:00 PM) and water (10:30 AM, 3:00 PM, 6:30 PM) with **Daily Reminders** switches in Settings.
  - Added repository unit tests for `copyMealSlotFromDate`, `getThemePreference`/`saveThemePreference`, and `getReminderPreferences`/`saveReminderPreferences`.
- **Verification:** `npx expo lint` passed (exit code `0`, 0 errors, 0 warnings); `npx tsc --noEmit` passed (exit code `0`); `npm test` passed (`Test Suites: 10 passed, 10 total`, `Tests: 24 passed, 24 total`).

### `2026-12-11` — Full Dark Mode Pass Across All Screens & Charts
- **Files touched:** [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx), [src/app/(tabs)/diary.tsx](src/app/(tabs)/diary.tsx), [src/app/(tabs)/progress.tsx](src/app/(tabs)/progress.tsx), [src/app/(tabs)/settings.tsx](src/app/(tabs)/settings.tsx), [src/app/(food)/food/index.tsx](src/app/(food)/food/index.tsx), [src/app/(food)/food/[id].tsx](src/app/(food)/food/[id].tsx), [src/app/(food)/food/create.tsx](src/app/(food)/food/create.tsx), [src/app/(food)/saved-meals.tsx](src/app/(food)/saved-meals.tsx), [src/app/onboarding/index.tsx](src/app/onboarding/index.tsx), [src/components/common/WaterTracker.tsx](src/components/common/WaterTracker.tsx), [src/components/common/WeightTrendChart.tsx](src/components/common/WeightTrendChart.tsx), [src/components/common/MealEntryRow.tsx](src/components/common/MealEntryRow.tsx), [src/components/common/AppErrorBoundary.tsx](src/components/common/AppErrorBoundary.tsx)
- **What changed:**
  - Added `dark:` background, surface (`#18251E`), secondary (`#223128`), border (`#2A3A30`), and text (`#F1F5F2`, `#A7B5AA`, `#7BC49A`) classes across all cards, headings, chips, inputs, and buttons.
  - Updated `WeightTrendChart.tsx` SVG gridlines, axis labels, gradient/stroke, and points to use `palette` from `useAppTheme()`, and wired `useAppTheme()` into `(food)` screens and `diary.tsx` navigation icons.
- **Verification:** `npx expo lint` passed (exit code `0`, 0 errors, 0 warnings); `npx tsc --noEmit` passed (exit code `0`); `npm test` passed (`Test Suites: 10 passed, 10 total`, `Tests: 24 passed, 24 total`).

### `2026-12-11` — BMI Healthy-Weight Assessment & Post-Onboarding App Guide
- **Files touched:** [src/features/nutrition/bmi.utils.ts](src/features/nutrition/bmi.utils.ts), [src/features/nutrition/__tests__/bmi.utils.test.ts](src/features/nutrition/__tests__/bmi.utils.test.ts), [src/app/guide.tsx](src/app/guide.tsx), [src/app/onboarding/index.tsx](src/app/onboarding/index.tsx), [src/app/(tabs)/progress.tsx](src/app/(tabs)/progress.tsx), [src/app/(tabs)/settings.tsx](src/app/(tabs)/settings.tsx)
- **What changed:**
  - Added `calculateBmi`, `getBmiAssessment` (WHO Underweight / Healthy / Overweight / Obese), and `getHealthyWeightRangeKg` in `bmi.utils.ts` with unit tests.
  - Added live **BMI & Healthy Weight Check** cards in Onboarding (Step 2, showing current BMI, target BMI, and healthy weight range for height) and in Progress (`progress.tsx`, showing current & target BMI status).
  - Created `src/app/guide.tsx` (`/guide`) explaining every tab (Home, Diary, Progress, Food Database & Saved Meals, Settings) and what the user can do in each. First-time onboarding redirects to `/guide` (profile edits continue to `/(tabs)`), and Settings includes an **App Guide** button to revisit it anytime.
- **Verification:** `npx expo lint` passed (exit code `0`, 0 errors, 0 warnings); `npx tsc --noEmit` passed (exit code `0`); `npm test` passed (`Test Suites: 11 passed, 11 total`, `Tests: 27 passed, 27 total`).

### `2026-12-11` — Show BMI Health Status Pills on Home & Progress Top Cards
- **Files touched:** [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx), [src/app/(tabs)/progress.tsx](src/app/(tabs)/progress.tsx)
- **What changed:** Added a tappable BMI status pill (`Healthy Weight · BMI X` / `Overweight · BMI X`) under the Home header date (linking to Progress), and added inline BMI status pills inside the `Current Weight` and `Target Weight` cards at the top of Progress.
- **Verification:** `npx expo lint` passed (exit code `0`, 0 errors, 0 warnings); `npx tsc --noEmit` passed (exit code `0`); `npm test` passed (`Test Suites: 11 passed, 11 total`, `Tests: 27 passed, 27 total`).

### `2026-12-11` — Semantic Color Polish (Hydration Blue, Meal Icon Badges & Macro Accents)
- **Files touched:** [src/components/common/MealIconBadge.tsx](src/components/common/MealIconBadge.tsx), [src/components/common/WaterTracker.tsx](src/components/common/WaterTracker.tsx), [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx), [src/app/(tabs)/diary.tsx](src/app/(tabs)/diary.tsx)
- **What changed:**
  - Created `MealIconBadge` with distinct semantic icon badges for Breakfast (`Sunrise` amber), Lunch (`Sun` green), Dinner (`Moon` indigo), and Snacks (`Apple` rose), wired into Home and Diary.
  - Updated `WaterTracker` to use Hydration Blue (`#4785B8` / `#82B8E5` and `#EBF3FA` / `#203447`) for the intake total, goal button, `+250/+500 ml` quick-add buttons, and custom add button.
  - Added colored top accent borders (`borderTopWidth: 3`) on `MacroCard` (Protein blue, Carbs amber, Fat rose) and crisp `1px` borders on Home & Diary cards for light and dark mode contrast.
- **Verification:** `npx expo lint` passed (exit code `0`, 0 errors, 0 warnings); `npx tsc --noEmit` passed (exit code `0`); `npm test` passed (`Test Suites: 11 passed, 11 total`, `Tests: 27 passed, 27 total`).

### `2026-12-11` — Daily Steps Tracker (`expo-sensors` Pedometer + Manual/Quick-Add & DB v2)
- **Files touched:** [package.json](package.json), [package-lock.json](package-lock.json), [src/database/migrations/002_steps_logs.ts](src/database/migrations/002_steps_logs.ts), [src/database/database.ts](src/database/database.ts), [src/database/backup/backup.service.ts](src/database/backup/backup.service.ts), [src/database/__tests__/test-db.ts](src/database/__tests__/test-db.ts), [src/database/repositories/steps.repository.ts](src/database/repositories/steps.repository.ts), [src/database/repositories/settings.repository.ts](src/database/repositories/settings.repository.ts), [src/components/common/StepsTracker.tsx](src/components/common/StepsTracker.tsx), [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx), [src/app/guide.tsx](src/app/guide.tsx), [src/database/repositories/__tests__/steps.repository.test.ts](src/database/repositories/__tests__/steps.repository.test.ts), [src/database/repositories/__tests__/settings.repository.test.ts](src/database/repositories/__tests__/settings.repository.test.ts)
- **What changed:**
  - Installed `expo-sensors` via `npx expo install` and added SQLite migration v2 (`002_steps_logs.ts`, `DATABASE_VERSION = 2`) creating `step_logs` + `idx_step_logs_logged_at` (and updated `clearUserData` + `test-db.ts`).
  - Added `StepsRepository` (`addSteps`, `getLogsForDate`, `getTotalForDate`, `deleteStepLog`) and `SettingsRepository.getStepsGoal` / `saveStepsGoal` (default `8,000` steps).
  - Built `StepsTracker.tsx` with Activity Amber accents, estimated active burn (`~kcal`), live `Pedometer.watchStepCount` toggle (`Stop & Save`), iOS `getStepCountAsync` sync, `+1,000` / `+2,500` quick-add, manual entry, editable daily goal, and entry deletion, wired into Home (`index.tsx`) and `guide.tsx`.
  - Added unit tests for `StepsRepository` and `SettingsRepository` steps goal.
- **Verification:** `npx expo lint` passed (exit code `0`, 0 errors, 0 warnings); `npx tsc --noEmit` passed (exit code `0`); `npm test` passed (`Test Suites: 12 passed, 12 total`, `Tests: 29 passed, 29 total`).

### `2026-12-11` — Weight-Scaled Walking Calorie Burn in Steps & Home Balance
- **Files touched:** [src/features/nutrition/steps.utils.ts](src/features/nutrition/steps.utils.ts), [src/features/nutrition/__tests__/steps.utils.test.ts](src/features/nutrition/__tests__/steps.utils.test.ts), [src/components/common/StepsTracker.tsx](src/components/common/StepsTracker.tsx), [src/app/(tabs)/index.tsx](src/app/(tabs)/index.tsx)
- **What changed:**
  - Added `estimateWalkingCalories(steps, weightKg)` in `steps.utils.ts` (scaling from ~`0.04 kcal/step` at `70 kg`) with unit tests.
  - Updated `StepsTracker` to display weight-scaled `~X kcal burned` in the summary and per step log entry.
  - Updated Home's **DAILY CALORIE GOAL** card (`index.tsx`) to display `Walk burn: +X kcal` when steps are logged and include it in `Remaining` / progress bar calculation.
- **Verification:** `npx expo lint` passed (exit code `0`, 0 errors, 0 warnings); `npx tsc --noEmit` passed (exit code `0`); `npm test` passed (`Test Suites: 13 passed, 13 total`, `Tests: 32 passed, 32 total`).

### `2026-12-12` — Extended Indian Food Dataset (`food_seed_v4`, 125 Foods)
- **Files touched:** [src/database/seed/foods.seed.ts](src/database/seed/foods.seed.ts), [src/database/seed/servings.seed.ts](src/database/seed/servings.seed.ts), [src/database/seed/seed-food.ts](src/database/seed/seed-food.ts), [src/app/guide.tsx](src/app/guide.tsx), [src/database/repositories/__tests__/food.repository.test.ts](src/database/repositories/__tests__/food.repository.test.ts)
- **What changed:**
  - Added 62 Indian foods (bringing `INITIAL_FOODS` to 125 items) covering regional breads & millets (`Jowar Bhakri`, `Bajra Bhakri`, `Ragi Mudde`, `Methi Thepla`, `Paneer/Gobhi Paratha`, `Appam`, `Uttapam`, `Dhokla`, `Moong Dal Chilla`), dals & curries (`Dal Makhani`, `Chana/Masoor Dal`, `Kadhi Pakora`, `Matar/Kadai/Butter Paneer`, `Chicken/Fish/Mutton/Egg Curry`, `Tandoori Chicken`, `Butter Chicken`), rice dishes (`Khichdi`, `Veg Pulao`, `Lemon/Curd Rice`, `Egg Biryani`), soya/pulses, chutneys, snacks, sweets, and beverages.
  - Added 62 matching Indian portion presets (`1 bhakri`, `1 katori`, `1 thepla`, `1 samosa`, `1 glass`, etc.) in `servings.seed.ts` and bumped `seed-food.ts` to `food_seed_v4`.
- **Verification:** `npx expo lint` passed (exit code `0`, 0 errors, 0 warnings); `npx tsc --noEmit` passed (exit code `0`); `npm test` passed (`Test Suites: 13 passed, 13 total`, `Tests: 32 passed, 32 total`).

### `2026-12-12` — Fix Category Filter Chip Flex Stretching/Clipping in Food Database
- **Files touched:** [src/app/(food)/food/index.tsx](src/app/(food)/food/index.tsx)
- **What changed:** Wrapped the horizontal category `ScrollView` in a `shrink-0` container with `grow-0 shrink-0` and `items-center` on `contentContainerClassName` so filter pills keep a consistent height whether 1 or 125 foods are shown.
- **Verification:** `npx expo lint` passed (exit code `0`, 0 errors, 0 warnings); `npx tsc --noEmit` passed (exit code `0`); `npm test` passed (`Test Suites: 13 passed, 13 total`, `Tests: 32 passed, 32 total`).
