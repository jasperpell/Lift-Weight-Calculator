import SwiftUI

struct ContentView: View {
    @EnvironmentObject var store: CalculatorStore

    var body: some View {
        TabView {
            CalculatorView()
                .tabItem {
                    Label("Calculator", systemImage: "scalemass.fill")
                }

            InventoryView()
                .tabItem {
                    Label("Plates", systemImage: "list.bullet")
                }
        }
        .tint(Color(hex: "#0A84FF"))
        .onAppear {
            // Style the tab bar for dark theme
            let appearance = UITabBarAppearance()
            appearance.configureWithOpaqueBackground()
            appearance.backgroundColor = UIColor(red: 6/255, green: 4/255, blue: 26/255, alpha: 0.97)

            let normalAttr: [NSAttributedString.Key: Any] = [
                .foregroundColor: UIColor(white: 1, alpha: 0.4)
            ]
            let selectedAttr: [NSAttributedString.Key: Any] = [
                .foregroundColor: UIColor(red: 10/255, green: 132/255, blue: 1.0, alpha: 1.0)
            ]

            appearance.stackedLayoutAppearance.normal.titleTextAttributes = normalAttr
            appearance.stackedLayoutAppearance.selected.titleTextAttributes = selectedAttr
            appearance.stackedLayoutAppearance.normal.iconColor = UIColor(white: 1, alpha: 0.4)
            appearance.stackedLayoutAppearance.selected.iconColor = UIColor(red: 10/255, green: 132/255, blue: 1.0, alpha: 1.0)

            UITabBar.appearance().standardAppearance = appearance
            UITabBar.appearance().scrollEdgeAppearance = appearance
        }
    }
}
