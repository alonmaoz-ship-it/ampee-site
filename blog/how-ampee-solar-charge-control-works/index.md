# How ampee's solar charge control works: the loop, the numbers and the limits

ampee recalculates your spare solar every 30 seconds and sets your EV's charge current to match. Here is the formula, the default settings, how it handles clouds, home batteries and departure times, and what it won't do.

By The ampee team. Published 2026-12-20, updated 2026-12-24.
Source: https://ampee.io/blog/how-ampee-solar-charge-control-works/

ampee is an iPhone and Android app that sets your electric car's charge current to the solar power your home isn't using. Every 30 seconds it takes the newest reading of your solar production and home use, works out the spare power, turns it into amps and sends that to the car or charger. This page sets out exactly how that works, with the default numbers, so you can check what to expect from your own setup.

The figures below are ampee's defaults as of December 2026. Several of them, such as the buffer and the maximum current, can be changed per car in the app.

## The control loop

ampee runs one loop per car. Each pass:

1. Reads the latest solar production and home consumption for your home.
2. Works out the spare solar power.
3. Turns that power into a whole number of amps.
4. Sends the new current to the car (a Tesla) or to the charger (an OCPP 1.6 charger, for any other EV).

The loop runs every 30 seconds. A Tesla also streams its charging state to ampee through Tesla's Fleet Telemetry, so when the car starts charging the loop runs at once rather than waiting for the next pass. If you tap Boost or Solar in the app, ampee acts on it by the next pass.

## How spare solar is calculated

The spare power is:

available = solar production − home use − buffer

The buffer is a small safety margin so a brief dip doesn't pull power from the grid. It defaults to 200 W per car, and you can set it from 0 to 2,000 W (**Min surplus** in the app's advanced settings).

To avoid chasing every flicker of the kettle or the fridge, ampee averages the available power over the last 8 passes. That average is dropped at once when solar jumps or falls by more than 800 W in one pass, or when home use jumps by more than 1,000 W, so a passing cloud or the dryer starting is handled on the next pass instead of minutes later.

If your energy monitor measures the whole home, including the car, ampee subtracts the car's own draw so it doesn't count the car as house load.

## From watts to amps

ampee divides the available power by your supply's watts per amp and rounds down:

- **Single phase:** watts per amp is the supply voltage, 240 V by default.
- **Three phase:** watts per amp is √3 × the line voltage, about 693 W per amp at 400 V.

Rounding down means the car takes slightly less than the spare power, not more. To avoid overshoot, the current rises by at most 4 A per pass and falls by at most 2 A per pass, apart from the sudden drops above. ampee also checks the car's measured power against the setting and corrects a phase setting that is clearly wrong.

Worked example on a single-phase 240 V home: solar 5,000 W, home use 1,500 W, buffer 200 W. Available is 3,300 W, and 3,300 ÷ 240 = 13.75, so the target is 13 A, which the car reaches over a few passes.

## Minimum and maximum current

| Setting | Default |
|---|---|
| Minimum current, OCPP chargers | 6 A (the lowest current the J1772 standard allows) |
| Minimum current, Tesla | 6 A, and it can be lowered to 2 A in the ampee web app |
| Maximum current | 48 A, or 32 A on 230 V single-phase homes |

ampee never sends a current outside the car's minimum and maximum.

When the spare solar falls below the minimum:

- **Tesla:** ampee keeps the car at the minimum for up to 10 minutes (20 passes) before stopping, so a dryer cycle or a cloud doesn't end the session.
- **OCPP charger:** ampee pauses the charger at 0 A and keeps the session open, then raises the current again when solar returns. It doesn't send a stop, because some chargers lock when told to stop.

Charging starts again when the spare power covers at least the minimum current. Before waking a sleeping Tesla, ampee waits for that surplus to hold for 150 seconds.

## Homes with a battery

- In solar mode, power flowing out of a home battery is always subtracted, so the car never charges from your battery.
- If the battery discharges more than 1,500 W, ampee stops the car's charge on that pass.
- With battery priority on, the battery fills first: the car only gets power beyond what the battery is taking, until the battery reaches the level you set (90% by default). A battery at 98% or more counts as full.

With more than one car at a home, ampee splits the spare power between them so their combined draw stays within it.

## Charging modes

- **Solar:** follows spare solar, as above, up to a charge limit of 90% by default.
- **Boost:** charges at the maximum current for 30 minutes, then goes back to solar.
- **Overnight:** waits until your time-of-use rate is outside its peak and partial-peak hours, then charges from the grid to 80% by default. With no peak hours saved, it starts at once.
- **Charge to:** charges at the maximum current to a set level, then goes back to solar.
- **Pause:** keeps the car from charging until you tap Solar.

You can also add charging windows under Automations, and a grid top-up window for off-peak hours in Settings. In the web app, **Restart gap** (off by default) makes ampee wait, after solar fills the car to its limit, until the battery has dropped by the amount you set before it charges on solar again.

**Battery safety floor:** if the battery of a car that reports its level drops below 10%, in any mode except Pause, ampee charges it from the grid back up to that level. You can change the level, or set it to 0 to turn this off.

**Departure time:** if you set a departure time and level, and the car is below that level within 8 hours of departure, ampee switches to Charge to, which can use grid power, so the car is ready when you leave. With battery priority on, an automatic departure charge stays on solar only. Departure charging needs the car's battery level, which Teslas report and most cars on OCPP chargers don't.

## Where the readings come from

How closely ampee can follow your solar depends on how fresh the readings are:

| Source | How often ampee gets a new reading |
|---|---|
| ampee local bridge (a small program on your home network) | every 5 to 20 seconds, depending on the inverter |
| Sense energy monitor | every 30-second pass |
| Emporia Vue energy monitor | every minute |
| Tesla Powerwall | every 60 seconds while charging, otherwise every 5 minutes |
| Fronius and AlphaESS cloud | every minute while charging |
| Most other inverter cloud services | every 5 minutes |

Readings more than 2 minutes old are treated as stale. A stale cloud reading can only lower the current, never raise it, and if a solar source goes silent for about 90 seconds, ampee holds the car rather than guess.

The full list of supported cars, chargers, inverters and monitors is on the [integrations page](https://api.ampee.io/integrations).

## How commands reach the car

- **Tesla:** through Tesla's Fleet API and Vehicle Command Proxy, using the set charging amps, charge start and charge stop commands. ampee doesn't resend the same current within 60 seconds, and it checks the car's state 90 seconds after a start or stop.
- **Other EVs:** through an OCPP 1.6 charger, using a charging profile in whole amps.

## What it won't do

- Charge from your own solar at night. Overnight charging uses the grid.
- Guarantee a full battery. On a cloudy day or with a small array, the car gets less.
- Exceed the maximum current you set for the car.
- Draw your home battery down in solar mode.
- Change your charging because of a weather forecast. ampee follows the solar you have right now. It can send you an evening alert when tomorrow looks cloudy.

## FAQ

### How quickly does ampee react to a cloud?

Within one 30-second pass when solar drops by more than 800 W, provided your solar readings are that fresh. With a 5-minute cloud source, ampee can only react as fast as the readings arrive, which is why a local bridge or an energy monitor gives a closer match.

### Does ampee need a home battery?

No. The car's own battery stores the spare solar. If you do have a home battery, ampee protects it as described above.

### Will the car pull power from the grid?

ampee aims to take only spare solar, with a 200 W buffer by default, and rounds the current down. Short dips can still draw a little from the grid before the next pass catches them. Departure, Boost, Overnight and Charge to modes use grid power on purpose, and so does the battery safety floor (10% by default, for cars that report their battery level).

### What data does ampee use?

Your solar and home energy readings and your car's charging state, to run the loop above. ampee's [privacy policy](https://api.ampee.io/privacy) lists what it collects and how to delete it, and the [security page](https://ampee.io/security/) explains how it is protected.
