Pod::Spec.new do |s|
  s.name           = 'SeerialPlayer'
  s.version        = '0.1.0'
  s.summary        = 'Native audio engine of Seerial Music'
  s.description    = 'AVQueuePlayer based engine with passthrough streaming, Dolby Atmos spatial audio, Now Playing and remote commands.'
  s.author         = 'Seerial'
  s.homepage       = 'https://github.com/juanllavero/seerial'
  s.license        = 'GPL-3.0-only'
  s.platforms      = { :ios => '26.0' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift}"
end
