# Calorie Tracker — Production Readiness Checklist

> Actionable checklist of what is already solid and what is still needed before shipping **Calorie Tracker** to production (Play Store / App Store).  
> Related architecture & change log: [FLOW_AND_CHANGES.md](./FLOW_AND_CHANGES.md)

---

## Current Status: Working MVP / Beta

### Already Solid
- [x] Offline-first local SQLite database (`health.db`) with `WAL` mode, foreign keys, versioned migrations (`PRAGMA user_version`), and indexes ([`src/database/database.ts`](./src/database/database.ts), [`src/database/migrations/001_initial_schema.ts`](./src/database/migrations/001_initial_schema.ts)).
- [x] Snapshot-based `meal_entries` so historical diary logs stay accurate if food definitions change.
- [x] Core daily loop: Onboarding target calculation, food search & portion scaling, meal logging, Home dashboard, multi-day Diary, Progress weight chart (`react-native-svg`), and Water intake + goal persistence.
- [x] Strict TypeScript passing (`npx tsc --noEmit`).

---

## 1. Critical Blockers (Must Fix Before Launch)

- [x] **First-launch onboarding gate (`/` routing)**
  - Check `ProfileRepository.getProfile()` at app entry ([`src/app/index.tsx`](./src/app/index.tsx)) and redirect new users without a profile to `/onboarding` (and existing users to `/(tabs)`).
  - Add a visible `"Set up profile"` CTA on the `"No nutrition goal found for today"` card in [`src/app/(tabs)/index.tsx`](./src/app/(tabs)/index.tsx).
- [x] **Fix onboarding upsert & post-save destination**
  - Reuse the existing profile `id` in [`src/app/onboarding/index.tsx`](./src/app/onboarding/index.tsx) (`existing?.id ?? randomUUID()`) and prefill form fields when editing, because `ProfileRepository.getProfile()` uses `LIMIT 1`.
  - Redirect to `/(tabs)` instead of `/food` after completing onboarding.
- [x] **Remove duplicate `/diary` route conflict**
  - Remove legacy [`src/app/diary/index.tsx`](./src/app/diary/index.tsx) so [`src/app/(tabs)/diary.tsx`](./src/app/(tabs)/diary.tsx) is the sole `/diary` route.
  - Remove unused empty `src/app/meals/` directory.
- [x] **Build the `Settings` tab**
  - Replace the placeholder in [`src/app/(tabs)/settings.tsx`](./src/app/(tabs)/settings.tsx) with profile view/edit, daily calorie & macro target editing (`DailyGoalRepository`, `"manual"` vs `"automatic"`), water goal configuration (`SettingsRepository`), backup controls (last backup status, `"Back Up Now"`, Android SAF folder picker via `pickAndroidBackupDirectory`, `"Restore"` from backup), and data reset/clear options.

---

## 2. Core Feature & Bug Fixes

- [x] **Custom foods, servings & favorites UI**
  - Wire [`FoodRepository.createCustomFood`](./src/database/repositories/food.repository.ts), `addServing`, and `is_favorite` toggling into the UI so users are not limited to the 13 seeded foods in [`foods.seed.ts`](./src/database/seed/foods.seed.ts).
  - Replace `development-estimate` seed data with verified nutrition values and expand the food catalog.
- [x] **Pass `mealType` from Home `+ Add food`**
  - Update [`src/app/(tabs)/index.tsx`](./src/app/(tabs)/index.tsx) to pass `{ pathname: "/food", params: { mealType: meal.type } }` (matching [`src/app/(tabs)/diary.tsx`](./src/app/(tabs)/diary.tsx)) so Lunch/Dinner/Snacks pre-select automatically.
- [x] **Sync `MealEntryRow` edit state & extract shared UI**
  - Reset `quantity` state when entering edit mode in `MealEntryRow` inside [`src/app/(tabs)/index.tsx`](./src/app/(tabs)/index.tsx) (matching `DiaryEntryRow`), and extract shared meal-row / macro-sum helpers into `src/components/` and `src/features/`.
- [x] **Allow deleting weight check-ins**
  - Wire `WeightRepository.deleteWeightLog` into [`src/app/(tabs)/progress.tsx`](./src/app/(tabs)/progress.tsx) with confirmation alert so users can remove typo entries.
- [x] **Saved Meals (optional for v1 or defer)**
  - Either implement UI for `saved_meals` / `saved_meal_items` or document as post-v1.

---

## 3. Engineering Quality & Resilience

- [x] **Configure ESLint (`npx expo lint`)**
  - Set up Expo's ESLint config so `npx expo lint` runs cleanly in CI and locally.
- [x] **Add automated tests**
  - Unit tests for [`calculateNutritionTargets`](./src/features/nutrition/goal-calculator.ts), [`calculateNutrition`](./src/features/nutrition/nutrition.utils.ts), and date-boundary logic (`getLocalDateString`).
  - Repository integration tests for `MealRepository`, `DailyGoalRepository`, `WeightRepository`, `WaterRepository`, and `SettingsRepository`.
- [x] **Add global ErrorBoundary & DB recovery**
  - Wrap [`RootLayout`](./src/app/_layout.tsx) in an error boundary and provide fallback UI if `initializeDatabase` fails.
- [x] **Remove debug `console.log` statements**
  - Clean up verbose logs in `databses.ts`, `seed-food.ts`, `food/index.tsx`, and `onboarding/index.tsx`.
- [x] **Rename `databses.ts` → `database.ts`**
  - Fix the filename typo across imports cleanly.

---

## 4. App Config, Cleanup & Store Release

- [x] **Prune unused dependencies in `package.json`**
  - Removed 11 unused packages (`@expo/ui`, `@hookform/resolvers`, `expo-glass-effect`, `expo-notifications`, `expo-web-browser`, `react-hook-form`, `zod`, `zustand`, `expo-symbols`, `expo-device`, `expo-image`); kept `expo-document-picker` for Settings Restore.
- [x] **Clean up `app.json`**
  - Updated splash screen `backgroundColor` from `#208AEF` to `#F7F8F5` and adaptive icon background to `#E8F2EC`.
  - Removed `"web": { "output": "server" }` for mobile-only SQLite target and added `ios.bundleIdentifier`.
  - Confirmed `/android` is gitignored for Expo CNG (`eas build`).
- [ ] **Set up `eas.json` & test release builds**
  - [x] Added [`eas.json`](./eas.json) (`development`, `preview`, `production` profiles).
  - [ ] Run `npx eas-cli@latest build --platform android --profile preview` / `production` and verify on a physical device.
- [ ] **Store compliance (App Store / Google Play)**
  - [x] In-app nutrition/medical disclaimer in Settings + local-only [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md) drafted.
  - [ ] Host `PRIVACY_POLICY.md` at a public URL and prepare store screenshots/metadata.
