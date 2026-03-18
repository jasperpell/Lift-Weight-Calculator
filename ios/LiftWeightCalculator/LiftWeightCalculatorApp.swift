import SwiftUI

@main
struct LiftWeightCalculatorApp: App {
    @StateObject private var store = CalculatorStore()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(store)
                .preferredColorScheme(.dark)
        }
    }
}
