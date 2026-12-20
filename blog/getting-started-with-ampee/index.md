# Getting started with ampee for solar-aware EV charging

How to set up ampee to charge your EV from spare rooftop solar without a home battery: check your car and charger, connect your solar, watch the live dashboard, then turn on solar charging and a departure time.

By The ampee team. Published 2026-12-20.
Source: https://ampee.io/blog/getting-started-with-ampee/

ampee is an iPhone and Android app that reads your home's live solar production and usage, then sets your car's charge rate to whatever solar is spare. Getting started takes four steps: check that your car or charger can take commands, connect your solar, watch the live dashboard, and turn on solar charging. You don't need a home battery or an electrician.

This guide walks through each step and says plainly what works with which setup, so you know what to expect before you sign up.

## Step 1: Check that your car or charger can connect

ampee controls charging in one of two ways.

- **A Tesla is controlled directly through the car.** You sign in with your Tesla account and add ampee's virtual key to the car. No smart charger is needed, and the Tesla Wall Connector or the portable charger both work.
- **Any other EV is controlled through the charger.** The charger needs to support OCPP 1.6 or 1.6J, the open standard that lets an app tell it how many amps to deliver. Wallbox Pulsar, ABB Terra AC, Schneider EVlink and EV Box Elvi are on the supported list, along with other OCPP 1.6 chargers.

If you drive a non-Tesla EV and your charger doesn't support OCPP, ampee can't control your charging yet. Check the [integrations list](https://api.ampee.io/integrations) before you go further.

## Step 2: Connect your solar

ampee needs a live reading of what your panels produce and what your home uses. Pick whichever source you have:

- **Your inverter.** SolarEdge, Fronius, Growatt, Solis, GoodWe, SolaX, Sungrow, Tesla Energy and Solarman-connected inverters connect through the maker's own sign-in or API.
- **A local bridge.** Enphase connects through a small bridge that reads your Envoy on your home WiFi about every 15 seconds. It runs on any computer that stays on, such as a spare laptop or a Raspberry Pi, and you set it up with one command from the app. Fronius can use a local bridge too.
- **A home energy monitor.** Sense and Emporia Vue monitors work, and so does a Tesla Energy Gateway.
- **Your own feed.** If you already send solar readings from Home Assistant, a Shelly or a script, you can point them at ampee instead.

Many inverters report only production, not how much your house is using. If yours is one of them, ampee asks you to pick the household profile that is closest to yours so it can estimate home usage. A whole-home monitor gives a measured figure instead.

## Step 3: Watch the live dashboard first

Before you hand over control, leave the app on the dashboard for a few hours on a sunny day. You'll see your solar production, your home's usage and the surplus between them. The dashboard, your live solar and your charging history are free, so you can check that the readings look right before you start a trial.

## Step 4: Turn on solar charging

Turn on solar charging for your car. From then on, ampee works out your surplus about every 30 seconds and sets the charge rate to match it:

- More spare solar means a faster charge.
- When a cloud passes or the house starts using more, the charge rate drops.
- With no surplus, charging pauses instead of drawing from the grid.

Your home's own usage always comes first, because only the spare solar is offered to the car. Charging starts once the surplus is enough for the charger's minimum current. On a typical 230V single-phase supply that is about 1.4kW for an OCPP charger. A Tesla can start lower, because ampee sets its charge current directly.

If you have a home battery, ampee can let it fill before the car gets the surplus, or share the surplus between them.

## Step 5: Add a schedule or departure time

Solar charging on its own depends on the weather. If you need a set amount of charge by a certain time, add one of these:

- **Departure charging.** Tell ampee when you leave and the battery level you need. It uses solar first and tops up from the grid only if solar won't get you there in time. This needs your car's battery level, which Teslas report. Most non-Tesla cars charged through an OCPP charger don't share their battery level, so this option isn't shown for them.
- **Charge Now and Charge To.** Start an immediate charge at a rate you pick, or charge a Tesla to a specific level.
- **Schedules and price rules.** Set off-peak windows for grid top-ups. In Australia ampee can use live Amber prices, and in the UK live Octopus Agile prices.

Grid top-ups are off by default. Turn them on only if you want them.

## Step 6: Check your results

The app keeps a running savings figure. It values the solar that actually went into your car at what that power would otherwise have cost you, minus what you'd have earned exporting it. Add your own electricity rates so the figure reflects your tariff. Without them it is an estimate. After a few weeks, compare it with your bills.

How much you save depends on your solar size, your driving, your rates and how often the car is home in daylight. Nobody can promise a figure without those numbers.

## What it costs

The dashboard, live solar and charging history are free. Solar charge control is a subscription with a 30-day free trial, and one subscription covers up to three cars in your home. In the US it is US$6.99 a month, and the App Store and Google Play show the price in your country. You can cancel at any time from the app, and the free dashboard stays.

## FAQ

### Do I need a home battery to use ampee?

No. Your car's battery stores the surplus solar. If you do have a home battery, ampee can let it fill first or share the surplus with the car.

### Does ampee work with my EV if it isn't a Tesla?

Yes, if it charges from a charger that supports OCPP 1.6 or 1.6J. ampee controls the charger rather than the car, so any make and model works on a supported charger.

### Do I need new hardware or an electrician?

No for most setups. ampee connects to the car, charger and inverter accounts you already have. The exception is a local bridge, such as the one for Enphase, which runs on a computer you already own or a small Raspberry Pi.

### How fast does ampee react to clouds?

It recalculates your surplus about every 30 seconds. How fresh the solar reading is depends on your source: a local bridge or home energy monitor gives near-live readings, while some inverter clouds only update every few minutes.

### Will ampee drain my car's 12V battery or charge it past my limit?

ampee only uses the car's own supported charging controls, respects your maximum charge level and minimum floor, and is designed to avoid waking the car more than it needs to.

### Where can I learn more for my country?

See the guides for [Australia](https://api.ampee.io/guides/solar-ev-charging-australia), the [UK](https://api.ampee.io/guides/solar-ev-charging-uk) and the [US](https://api.ampee.io/guides/charge-ev-from-solar-usa), or the comparison of [solar charging apps](https://api.ampee.io/guides/best-solar-ev-charging-apps).
