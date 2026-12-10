---
title: "decisio 0.62.0: estimate labels and update calibration from traffic"
summary: "See how many labels you may need for a certificate, and let eligible tasks update their calibration as you label live traffic."
date: 2026-12-10
tags: [release]
---

decisio can estimate how many labels a supported task needs to certify a target share of answers.
Tasks that serve calibration directly can also improve their probabilities as you label traffic.

- [Estimate how many labels you need](/docs/tasks/certify/#estimate-how-many-labels-you-need).
  Read `status.labels_needed` on the task, or supply `coverage_examples` at registration for a certificate from examples.
  When an estimate is unavailable, the status tells you why.
- [Update calibration from traffic](/docs/tasks/#update-calibration-from-traffic).
  Opt in to full traffic labels at registration and label the answers the server draws.
  A new fit takes effect only if it passes a test on separate audit labels.
  Register older tasks again to enable refits.

See the [release notes](/docs/releases/) for the full list of changes.
