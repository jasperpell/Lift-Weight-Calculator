import { Layout, LinearTransition, SlideInLeft, SlideOutLeft, FadeIn, FadeOut } from "react-native-reanimated";

export const plateRowLayoutTransition = Layout.springify();
export const plateRowRelayoutTransition = LinearTransition.delay(200).duration(1);
export const plateRowEntering = SlideInLeft.duration(200);
export const plateRowExiting = SlideOutLeft.duration(160);
export const plateRowFadeEntering = FadeIn.duration(200);
export const plateRowFadeExiting = FadeOut.duration(160);
