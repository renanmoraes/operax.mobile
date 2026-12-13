Pod::Spec.new do |s|
  s.name           = 'OperaxWatch'
  s.version        = '1.0.0'
  s.summary        = 'Envia o treino do plano para o Apple Watch pelo WorkoutKit'
  s.description    = 'Envia o treino do plano para o Apple Watch pelo WorkoutKit'
  s.license        = 'UNLICENSED'
  s.author         = 'Operax'
  s.homepage       = 'https://operax.digital'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://operax.digital' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.frameworks = 'HealthKit'
  # O WorkoutKit só existe do iOS 17 em diante: ligação fraca, para o app abrir no iOS 16.
  s.weak_frameworks = 'WorkoutKit'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
