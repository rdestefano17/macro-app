# Fuel – Nutrition & Recovery

Fuel is a mobile-first progressive web app (PWA) for iPhone that tracks calories, macros and recovery. You log a meal in a few seconds, an AI model estimates its nutrition, and your WHOOP recovery data shows up next to your daily and weekly intake trends.

## Features

- Log meals by text, photo, nutrition label scan, barcode, or saved presets
- Calorie and macro estimates from a Groq-hosted LLM, tracked against adaptive daily goals
- WHOOP API v2 integration through Netlify Functions, including OAuth token refresh, for recovery and strain insights
- Daily and weekly intake trends on a custom dashboard
- Date-keyed localStorage data model for meals, photos with portion scaling, hydration, and weight
- Prompts and JSON parsing that turn AI output into structured nutrition data and coaching feedback, with error handling for malformed AI responses, empty entries, and network failures
- Installs to the iPhone Home Screen as a standalone app, with a Home Screen widget and push notifications

## Tech stack

JavaScript, HTML/CSS, Progressive Web App (service worker and web app manifest), Groq API, WHOOP API v2 (OAuth), Netlify Functions, Netlify Blobs, Web Push

## How it runs

The app is deployed on Netlify. The serverless functions read their credentials from Netlify environment variables, so no keys are stored in this repository. Each user enters their own Groq API key in the app's settings.
