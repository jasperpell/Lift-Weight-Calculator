1. **Create `AnimatedNumber` component**
   - Implement `AnimatedNumber` in `components/AnimatedNumber.tsx` using `react-native-reanimated`.
   - The component should break a number into individual characters and animate their entrance/exit (using slide/fade).
   - For digit characters, it should animate transitions up/down when the digit value changes (ticker-tape effect).

2. **Update `app/(tabs)/index.tsx` (Barbell tab)**
   - Import `AnimatedNumber`.
   - Replace the static `Text` that displays `targetInput` (for non-web platforms) with `<AnimatedNumber value={targetInput || "0"} style={styles.bigInput} height={44} />`.
   - Update `styles.bigInput` to have `lineHeight` so the ticker tape effect has a strict boundary height.

3. **Update `app/(tabs)/pr.tsx` (PR Calculator tab)**
   - Import `AnimatedNumber`.
   - Replace the static `Text` for `weight` (Weight Lifted) with `<AnimatedNumber value={weight || "0"} style={styles.bigInput} height={44} />`.
   - Replace the static `Text` for `reps` (Reps Performed) with `<AnimatedNumber value={reps} style={styles.repsValue} height={44} />`.
   - Replace the static `Text` for `prResult.oneRepMax` (Estimated 1RM) with `<AnimatedNumber value={prResult.oneRepMax} style={styles.resultValue} height={72} />`.
   - Update the relevant styles (`bigInput`, `repsValue`, `resultValue`) to have an explicit `lineHeight`.

4. **Complete pre-commit steps**
   - Run type checks and basic test/validation commands as prescribed.
   - Complete pre-commit steps to ensure proper testing, verification, review, and reflection are done.
