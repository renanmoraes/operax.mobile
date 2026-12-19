import ExpoModulesCore
import Foundation
import HealthKit
import WorkoutKit

/// Manda o treino do plano para o app Exercício do Apple Watch (WorkoutKit, iOS 17 e watchOS 10).
/// O JSON vem de `src/features/fitness/appleWatch.ts`, que é quem decide etapas, medidas e alvos.
public final class OperaxWatchModule: Module {
  public func definition() -> ModuleDefinition {
    Name("OperaxWatch")

    Function("isSupported") { () -> Bool in
      if #available(iOS 17.0, *) {
        return WorkoutScheduler.isSupported
      }
      return false
    }

    /// Devolve "sent", "denied", "full", "unsupported" ou "failed".
    AsyncFunction("send") { (json: String) async throws -> String in
      if #available(iOS 17.0, *) {
        return try await WatchSender.send(json)
      }
      return "unsupported"
    }
  }
}

private struct PlanInput: Decodable {
  let date: String
  let workouts: [WorkoutInput]
}

private struct WorkoutInput: Decodable {
  let id: String
  let name: String
  let sport: String
  let warmup: StepInput?
  let blocks: [BlockInput]
  let cooldown: StepInput?
}

private struct BlockInput: Decodable {
  let repeats: Int
  let steps: [StepInput]
}

private struct StepInput: Decodable {
  let recovery: Bool
  let seconds: Double?
  let meters: Double?
  let alert: AlertInput?
}

private struct AlertInput: Decodable {
  let kind: String
  let min: Double
  let max: Double
}

@available(iOS 17.0, *)
private enum WatchSender {
  static func send(_ json: String) async throws -> String {
    let input = try JSONDecoder().decode(PlanInput.self, from: Data(json.utf8))
    var plans: [WorkoutPlan] = []
    for workout in input.workouts {
      guard let id = UUID(uuidString: workout.id), let custom = build(workout) else { return "unsupported" }
      plans.append(WorkoutPlan(.custom(custom), id: id))
    }
    guard !plans.isEmpty, let date = schedule(for: input.date) else { return "unsupported" }

    let scheduler = WorkoutScheduler.shared
    var state = await scheduler.authorizationState
    if state == .notDetermined {
      state = await scheduler.requestAuthorization()
    }
    guard state == .authorized else { return "denied" }

    // Mandar de novo troca o que ainda não foi feito. Treino de dias passados só sai quando falta lugar (limite da Apple).
    let ids = Set(plans.map { $0.id })
    let today = Calendar.current.startOfDay(for: Date())
    func isPast(_ item: ScheduledWorkoutPlan) -> Bool {
      guard let day = Calendar.current.date(from: item.date) else { return false }
      return day < today
    }
    for old in await scheduler.scheduledWorkouts where ids.contains(old.plan.id) && !isPast(old) {
      await scheduler.remove(old.plan, at: old.date)
    }
    let limit = WorkoutScheduler.maxAllowedScheduledWorkoutCount
    if await scheduler.scheduledWorkouts.count + plans.count > limit {
      for old in await scheduler.scheduledWorkouts where isPast(old) {
        await scheduler.remove(old.plan, at: old.date)
      }
      guard await scheduler.scheduledWorkouts.count + plans.count <= limit else { return "full" }
    }

    for plan in plans {
      await scheduler.schedule(plan, at: date)
    }
    let saved = Set(await scheduler.scheduledWorkouts.map { $0.plan.id })
    return ids.isSubset(of: saved) ? "sent" : "failed"
  }

  /// "2026-12-13" às 6h; se for hoje, agora.
  private static func schedule(for day: String) -> DateComponents? {
    let parts = day.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3 else { return nil }
    let now = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: Date())
    if now.year == parts[0], now.month == parts[1], now.day == parts[2] { return now }
    return DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: 6, minute: 0)
  }

  private static func build(_ input: WorkoutInput) -> CustomWorkout? {
    let activity: HKWorkoutActivityType
    switch input.sport {
    case "run": activity = .running
    case "bike": activity = .cycling
    case "row": activity = .rowing
    default: return nil
    }
    guard CustomWorkout.supportsActivity(activity) else { return nil }

    var valid = true
    func step(_ s: StepInput) -> WorkoutStep {
      let goal: WorkoutGoal
      if let meters = s.meters {
        goal = .distance(meters, .meters)
      } else if let seconds = s.seconds {
        goal = .time(seconds, .seconds)
      } else {
        goal = .open
      }
      // Meta que o relógio não aceita derruba o app ao agendar: melhor não mandar o treino.
      if !CustomWorkout.supportsGoal(goal, activity: activity, location: .outdoor) { valid = false }
      return WorkoutStep(goal: goal, alert: alert(s.alert, activity: activity))
    }

    let workout = CustomWorkout(
      activity: activity,
      location: .outdoor,
      displayName: input.name,
      warmup: input.warmup.map(step),
      blocks: input.blocks.map { block in
        IntervalBlock(
          steps: block.steps.map { IntervalStep($0.recovery ? .recovery : .work, step: step($0)) },
          iterations: block.repeats
        )
      },
      cooldown: input.cooldown.map(step)
    )
    return valid ? workout : nil
  }

  /// Alvo que o relógio não mede naquele esporte sai; a etapa continua.
  private static func alert(_ input: AlertInput?, activity: HKWorkoutActivityType) -> (any WorkoutAlert)? {
    guard let input, input.min > 0, input.min <= input.max else { return nil }
    let range = input.min...input.max
    let alert: any WorkoutAlert
    switch input.kind {
    case "speed": alert = SpeedRangeAlert.speed(range, unit: .metersPerSecond, metric: .current)
    case "heart_rate": alert = HeartRateRangeAlert.heartRate(range)
    case "power": alert = PowerRangeAlert.power(range, unit: .watts)
    default: return nil
    }
    return CustomWorkout.supportsAlert(alert, activity: activity, location: .outdoor) ? alert : nil
  }
}
