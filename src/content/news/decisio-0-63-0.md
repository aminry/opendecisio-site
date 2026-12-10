---
title: "decisio 0.63.0: find common task errors"
summary: "See which labels your task confuses and find the examples to review first."
date: 2026-12-10
tags: [release]
---

The task error report shows which labels your task most often gets wrong and points you to examples to review.
Call `GET /v1/tasks/{id}/report` to see confusion counts and per-label precision and recall from labelled traffic and registration examples.
Use the example references to look up the text in your own records.
Register older tasks again to get the registration part.

See [Find common errors](/docs/tasks/#find-common-errors) for how to read the report and the [release notes](/docs/releases/) for the full list of changes.
