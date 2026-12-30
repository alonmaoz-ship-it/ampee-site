# Getting started with ampee for solar-aware EV charging

How to set up ampee once so your EV charges from spare rooftop solar on its own: check your car and charger, connect your solar, then let it run.

By The ampee team. Published 2026-12-20, updated 2026-12-29.
Source: https://ampee.io/blog/getting-started-with-ampee/

ampee is an iPhone and Android app that reads your home's live solar production and usage, then sets your car's charge rate to whatever solar is spare. Setup means checking that your car or charger can take commands, connecting your solar and setting your electricity rate. After that ampee runs the charging by itself, so you don't need to keep the app or web dashboard open. You don't need a home battery or an electrician.

This guide walks through each step and says plainly what works with which setup, so you know what to expect before you sign up.

## Step 1: Check that your car or charger can connect

ampee controls charging in one of two ways.

- **A Tesla is controlled directly through the car.** You sign in to ampee with Google, Apple (on iPhone) or a code sent to your email, then connect your Tesla account and add ampee's virtual key to the car. No smart charger is needed, and the Tesla Wall Connector or the portable charger both work.
- **Any other EV is controlled through the charger.** The charger needs to support OCPP 1.6 or 1.6J, the open standard that lets an app tell it how many amps to deliver. Wallbox, Grizzl-E and Autel chargers have their own steps in the app. Wallbox Pulsar, ABB Terra AC, Schneider EVlink and EV Box Elvi are on the supported list, along with other OCPP 1.6 chargers.

If you drive a non-Tesla EV and your charger doesn't support OCPP, ampee can't control your charging yet. Check the [integrations list](https://api.ampee.io/integrations) before you go further.

## Step 2: Connect your solar

ampee needs a live reading of what your panels produce and what your home uses. Pick whichever source you have:

- **Your inverter.** Fronius, Growatt, Solis, GoodWe, SolaX, Sigenergy, AlphaESS, Sungrow and Tesla Energy systems connect through the maker's own sign-in, sharing or API. Solarman-connected inverters are set up in the ampee web app at app.ampee.io.
- **A local bridge.** Enphase and SolarEdge connect through a small bridge on your home network, not through their clouds. We stopped supporting those cloud connections because slow data made for a poor experience. The bridge runs on any computer that stays on, such as a spare laptop or a Raspberry Pi. You set up the Enphase one with one command from the app, and it reads your Envoy about every 15 seconds. ampee support sets up the SolarEdge one with you. Fronius can use a local bridge too.
- **A home energy monitor.** Sense and Emporia Vue monitors work, and so does a Tesla Energy Gateway.
- **Your own feed.** If you already send solar readings from Home Assistant, a Shelly or a script, you can point them at ampee instead.

Many inverters report only production, not how much your house is using. If yours is one of them, ampee asks you to pick the household profile that is closest to yours so it can estimate home usage. A whole-home monitor gives a measured figure instead.

The last setup step is your electricity rate. In the US you can look up your utility and plan by ZIP code. Anywhere, you can type what you pay per kWh and what you earn for exports, with up to six time-of-use periods. ampee uses it for your savings figure and to know which hours are off-peak.

## Step 3: Check your readings (optional)

When setup is finished, ampee switches solar charging on for your car, so there is nothing more you have to do. If you are curious, open the **Live** tab on a sunny day to see your solar production, your home's usage and the surplus between them. The dashboard, your live solar and your charging history are free, with or without a plan. If you want to check the readings before ampee touches the car, turn off **ampee is on** on the **Live** tab: ampee then sends no commands and leaves the car to you.

## Step 4: Let it charge on solar

Solar charging is on from the end of setup (the **Live** tab shows **ampee is on**). If you have a Tesla, set your home location too, so ampee knows when the car is at home. From then on, ampee works out your surplus about every 30 seconds and sets the charge rate to match it, from its own servers, whether or not the app is open:

- More spare solar means a faster charge.
- When a cloud passes or the house starts using more, the charge rate drops.
- With no surplus, charging pauses instead of drawing from the grid. The one exception is the battery safety floor: if a car that reports its battery level, like a Tesla, drops below 10%, ampee charges it from the grid back up to that level. You can change the floor or set it to 0 to turn it off.

Your home's own usage always comes first, because only the spare solar is offered to the car. Charging starts once the surplus is enough for the charger's minimum current. On a typical 230V single-phase supply that is about 1.4kW for an OCPP charger. A Tesla uses the same 6 amp minimum by default. The ampee web app lets you lower a Tesla's minimum to 2 amps, so it can start on less sun.

If you have a home battery, **Battery priority** in Settings lets it fill first, up to a level you choose, and gives the car what is left over. It is off by default.

## Step 5: Add a departure time or an automation

Solar charging on its own depends on the weather. If you need a set amount of charge by a certain time, add one of these:

- **Ready by departure.** In Settings, tell ampee when you leave and the battery level you need. If the car is still below that level 8 hours before you leave, ampee charges it at full speed, from the grid if needed. This needs your car's battery level, which Teslas report. Most non-Tesla cars charged through an OCPP charger don't share their battery level, so this option isn't shown for them.
- **Commands on the Live tab.** **Boost** charges at full speed for 30 minutes. **Overnight** charges from the grid in your off-peak hours, to 80% by default. **Charge now to a set %** charges at full speed to the level you pick. **Pause** stops charging until you tap **Solar**, which goes back to following your spare solar.
- **Automations.** On the Live tab, open Manage, then Automations. Add a charging window such as an overnight top-up or no charging at peak prices, or an alert, such as an evening heads-up when tomorrow looks cloudy.
- **Live prices.** In Australia ampee can charge on cheap grid power using live Amber prices, and in the UK live Octopus Agile prices.

Apart from the safety floor, grid top-ups are off by default. Turn them on only if you want them.

## Step 6: Check your results

The **Stats** tab keeps a running savings figure, your charging history and every session, which you can export as a CSV file. It values the solar that actually went into your car at what that power would otherwise have cost you, minus what you'd have earned exporting it. Add your own electricity rates so the figure reflects your tariff. Without them it is an estimate. After a few weeks, compare it with your bills.

How much you save depends on your solar size, your driving, your rates and how often the car is home in daylight. Nobody can promise a figure without those numbers.

## What it costs

The dashboard, live solar and charging history are free. Solar charge control is a subscription with a 30-day free trial, and one subscription covers up to three cars in your home. The trial starts when you connect your car, charger or solar and needs no card. When it ends, charge control stops and nothing is charged unless you subscribe. In the US the plan is US$6.99 a month or US$69.90 a year, and the App Store and Google Play show the price in your country. You can cancel at any time, and the free dashboard stays.

If you refer a friend, you each get 2 free months once their car has its first charging session. Free months start after a trial or paid plan ends.

## FAQ

### Do I need a home battery to use ampee?

No. Your car's battery stores the surplus solar. If you do have a home battery, ampee can let it fill first and give the car what is left over.

### Does ampee work with my EV if it isn't a Tesla?

Yes, if it charges from a charger that supports OCPP 1.6 or 1.6J. ampee controls the charger rather than the car, so any make and model works on a supported charger.

### Do I need new hardware or an electrician?

No for most setups. ampee connects to the car, charger and inverter accounts you already have. The exception is a local bridge, such as the ones for Enphase and SolarEdge, which runs on a computer you already own or a small Raspberry Pi.

### How fast does ampee react to clouds?

It recalculates your surplus about every 30 seconds. How fresh the solar reading is depends on your source: a local bridge or home energy monitor gives near-live readings, while some inverter clouds only update every few minutes.

### Will ampee drain my car's 12V battery or charge it past my limit?

ampee only uses the car's own supported charging controls, stops solar charging at the level you set (90% by default), and is designed to avoid waking the car more than it needs to.

### Where can I learn more for my country?

See the guides for [Australia](https://api.ampee.io/guides/solar-ev-charging-australia), the [UK](https://api.ampee.io/guides/solar-ev-charging-uk) and the [US](https://api.ampee.io/guides/charge-ev-from-solar-usa), or the comparison of [solar charging apps](https://api.ampee.io/guides/best-solar-ev-charging-apps).
