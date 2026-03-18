import SwiftUI

struct SegmentControl<T: Hashable>: View {
    let options: [T]
    let label: (T) -> String
    @Binding var selected: T

    var body: some View {
        HStack(spacing: 2) {
            ForEach(options, id: \.self) { option in
                Button {
                    withAnimation(.easeInOut(duration: 0.15)) {
                        selected = option
                    }
                } label: {
                    Text(label(option))
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(selected == option ? .white : Color(hex: "#EBEBF5").opacity(0.6))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 7)
                        .background(
                            Group {
                                if selected == option {
                                    RoundedRectangle(cornerRadius: 8)
                                        .fill(Color(hex: "#0A84FF"))
                                } else {
                                    RoundedRectangle(cornerRadius: 8)
                                        .fill(Color.clear)
                                }
                            }
                        )
                }
                .buttonStyle(.plain)
            }
        }
        .padding(3)
        .background(
            RoundedRectangle(cornerRadius: 11)
                .fill(Color.white.opacity(0.1))
                .overlay(
                    RoundedRectangle(cornerRadius: 11)
                        .stroke(Color.white.opacity(0.15), lineWidth: 1)
                )
        )
    }
}

// MARK: - Unit Segment Binding Wrapper

struct UnitSegmentControl: View {
    @EnvironmentObject var store: CalculatorStore

    var body: some View {
        SegmentControl(
            options: Unit.allCases,
            label: { $0.rawValue.uppercased() },
            selected: Binding(
                get: { store.unit },
                set: { store.setUnit($0) }
            )
        )
    }
}
