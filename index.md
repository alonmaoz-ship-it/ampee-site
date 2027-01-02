# ampee: never waste sunlight again

The solar EV charging app.

ampee matches your EV's charge rate to your spare home solar, so the sun you’d have sold cheaply turns into miles. It is a phone app for iPhone and Android, built for EV and rooftop solar homes.

Source: https://ampee.io/ (page text last updated 2026-12-29)

- **No Powerwall required:** works with any solar setup, battery or none.
- **3-minute setup:** connect your EV and solar accounts, then go.
- **Set it up once:** charging then runs by itself, with no app or dashboard to keep open.
- **Free to start:** free dashboard and a 30-day free trial of solar charge control.

Download: [App Store](https://apps.apple.com/app/id6787160832) · [Google Play](https://play.google.com/store/apps/details?id=io.ampee.app)

## See ampee at work

A 25-second intro, a quick tour of the app, and one real sunny day. A real day of solar EV charging at our home, recorded by ampee on 18 July 2026 in 4-minute readings. The home battery fills first, then the car takes the spare solar: about 7 kW at midday, turned down when the house needs more. That day, 43 of the 68 kWh of solar went into the car (whole home, estimated from the readings).

- [ampee in 25 seconds](https://ampee.io/videos/charge-your-ev-with-your-own-sunshine/) (0:25)
- [A quick tour of the ampee app](https://ampee.io/videos/ampee-app-tour/) (1:20)
- [Charging an EV on surplus solar: one real day](https://ampee.io/videos/one-real-day-of-solar-ev-charging/) (1:51)

## Your solar is worth more in your EV than on the grid

Exported solar usually earns a small credit, while buying power back costs far more. In California, for example, exported solar can earn roughly $0.03/kWh while imported electricity costs around $0.35/kWh. Where the export price is as high as the buying price, charging from solar doesn’t save money. ampee is set up for nearly every country, and the savings calculator on the page uses your country’s currency and typical prices.

## See what ampee could save you

Plug in your solar and driving habits for a personalized estimate of your monthly savings. The estimate uses typical electricity prices for your country, or your own prices (US visitors can look up their utility by ZIP code), your solar size, how many big appliances run in the day, each car’s weekly distance and days at home in daylight, and whether you have a home battery. It values each solar kWh your car uses at the gap between your import price and your export credit. [Savings calculator](https://api.ampee.io/savings-calculator).

## ampee reacts while your roof changes

With a Tesla, Fleet Telemetry lets ampee respond to charging changes as events. For every car, ampee works out your spare solar every 30 seconds and sets the charge current to match.

### Connect EV + solar

Link your EV and your solar data: Tesla Powerwall / Gateway, Enphase and SolarEdge (local bridge), Fronius, Solis, GoodWe, SolaX, Sigenergy, AlphaESS, Growatt and Sungrow (Australia), Sense and Emporia Vue monitors, or Shelly and Home Assistant through ampee’s Push API.

### Watch your spare solar

ampee watches production, home usage, and charging state so it knows when solar would otherwise leave the house.

### React every 30 seconds

The car ramps up when solar is abundant and backs off when clouds, appliances, or grid draw change the picture, as soon as your solar source reports it.

## Solar-aware charging without the battery buy-in

ampee is designed around existing solar households, not only the small slice that already paid for home storage.

- **Real-time Fleet Telemetry:** a Tesla reports its charging status as events, so ampee isn't waiting on slow polling loops to see what's happening at the car.
- **Multi-inverter support:** connect Tesla Powerwall / Gateway, Enphase and SolarEdge (local bridge), Fronius, Solis, GoodWe, SolaX, Sigenergy, AlphaESS, Growatt and Sungrow (Australia), Sense and Emporia Vue monitors, or Shelly and Home Assistant through ampee’s Push API as your solar source.
- **Departure charging:** tell ampee when you need the car ready, then let solar do as much of the work as possible.
- **Automations and alerts:** set charging windows, such as an overnight top-up or no charging at peak prices, and get an evening heads-up when tomorrow looks cloudy.
- **Savings stats:** free in the app’s Stats tab: see solar kWh captured, export value avoided, and how much charging shifted into your roof's output.
- **Push notifications:** know when solar charging starts, pauses, catches a cloud bank, or finishes before departure.

## How fresh is your solar reading?

ampee recalculates your charge rate about every 30 seconds, using the newest reading it has. How new that reading is depends on where it comes from.

| Your solar source | ampee gets a new reading |
| --- | --- |
| Local bridge on your home network (Enphase, SolarEdge, Sungrow, SolaX, Sigenergy) | every 5 to 20 seconds |
| Sense monitor | about every 30 seconds |
| Emporia Vue monitor | about every minute |
| Tesla Powerwall | about every minute while your car charges |
| Fronius or AlphaESS cloud | checked about every minute while your car charges |
| GoodWe, Solis, Growatt, Sungrow, SolaX, Sigenergy, FranklinWH or Solarman cloud | about every 5 minutes |
| Push API (Home Assistant, Shelly or your own script) | as often as you send one |

A maker’s cloud may itself update less often than ampee reads it. Checked January 2027.

## What ampee users say

The written reviews ampee has on the App Store, quoted as posted. App Store ratings on December 21, 2026: 4.3 out of 5 from 4 ratings in the US, and 5.0 from 1 rating in Australia.

> **Very good app** (5 stars)
>
> I have been using this software for several months. It has undergone considerable enhancement over that time. It now exceeds the capabilities of the discontinued ChargeHQ software that I’d previously been using. Ampee reliably and efficiently utilises excess solar to charge my Tesla utilising my Fronius inverter and consumption meter. Because I have a 3 phase home it can uniquely also reduce the minimum charging amps per phase to be within the capacity of my 5kW solar system -something the standard Tesla charging software cannot do. I would highly recommend this app to anyone wanting to only run their EV on sunshine!
>
> blakey!, [App Store, Australia](https://apps.apple.com/au/app/id6787160832), Nov 1, 2026

> **Love it!** (5 stars)
>
> Great app! I just started using it, and setup was incredibly easy. If you have solar panels and an EV, this is a smart way to use your excess solar energy instead of exporting it to the grid. My car charges automatically when there’s surplus solar, and I’m already seeing the benefits.
>
> MovieNight123, [App Store, US](https://apps.apple.com/us/app/id6787160832), Aug 5, 2026

> **Good value for money** (5 stars)
>
> I have it for a couple of weeks it saved me 22$. Good app, I like it
>
> imvestor2, [App Store, US](https://apps.apple.com/us/app/id6787160832), Aug 5, 2026

## Pricing

Watch your solar for free. Charge on it for US$6.99 a month. Prices here are in US dollars; your app store shows the price in your own currency.

- **Free, $0 forever:** live dashboard (your solar, home use and charging), your exported surplus in kWh and dollars on days it adds up, charging history and the Stats tab with your solar savings. No card, no trial clock. View only: automatic charging comes with the trial and the paid plan.
- **ampee charge control, US$6.99 a month per home** (or US$69.90 a year, which is two months free): everything in Free, plus automatic solar-surplus charge control checked about every 30 seconds, smart schedules and departure charging, Boost, Overnight and charge-to-a-set-% buttons, rate plan suggestions when a cheaper one fits your charging, and home-battery-aware charging. One price covers every EV in your home, up to 3 cars. 30-day free trial, no card needed.

## What solar EV owners ask first

### What will ampee cost?

Free, with no card: the Live dashboard (your solar, home use and charging), your charging history, and the Stats tab with your energy stats and solar savings. Active solar charge control is US$6.99 a month per home (or US$69.90 a year), with a 30-day free trial that needs no card, and that one price covers every EV in your home, up to 3 cars. Full pricing: https://api.ampee.io/pricing. To estimate your savings, use the [savings calculator](https://ampee.io/#calculator).

### Do I need a Powerwall?

No. That’s the point: ampee allows solar-matched EV charging to solar households that do not necessarily have a home battery.

### Which EVs work with ampee?

Any EV can work with ampee. Teslas connect directly through your Tesla account, with no smart charger needed. Any other make or model works when it’s plugged into a supported OCPP 1.6 or 1.6J smart charger, because the control happens at the charger.

### Which solar systems are supported?

ampee supports Tesla Powerwall / Gateway, Enphase and SolarEdge (local bridge), Fronius, Solis, GoodWe, SolaX, Sigenergy, AlphaESS, Growatt and Sungrow (Australia), Sense and Emporia Vue monitors, or Shelly and Home Assistant through ampee’s Push API as solar inputs. We stopped supporting the Enphase and SolarEdge cloud connections because their slow data made for a poor experience. The local bridge gives a much better one, and it runs on any computer at home that stays on. ampee support sets up the SolarEdge one with you. You don’t need a whole-home consumption meter or CT clamp: if your inverter reports production only, you pick your typical home use during setup and ampee leaves that much solar for the house. A Powerwall gateway, Sense, Emporia Vue or an inverter with its own consumption meter gives ampee live home use instead. For the car, Tesla owners connect their Tesla account; other EVs need an OCPP 1.6 or 1.6J smart charger. The current list is at https://api.ampee.io/integrations.

### Do I need new hardware or an electrician?

No. ampee is software that connects to systems you already have, with no rewiring and no on-site install. Enphase and SolarEdge owners need an always-on computer at home, such as a spare laptop or a Raspberry Pi, to run the local bridge. EVs other than a Tesla need a supported smart charger.

### How do I set up ampee?

Create an account with Google, Apple (on iPhone) or an emailed code. Connect your car or its smart charger, connect your solar or a home energy monitor, and set your electricity rate. For many setups that takes a few minutes, and ampee handles the charging from there.

### Do I need to keep the app or dashboard open?

No. Set ampee up once and it charges your car on your spare solar by itself. The charging is run from ampee’s servers, so the app can stay closed and you don’t need the web dashboard at all. Just plug in as usual. Open ampee only if you want to see your solar, change a setting or charge right away, or if it asks you to sign in to your car or solar account again. Enphase and SolarEdge owners need the computer running their local bridge to stay on. Automatic charging needs the free trial or a plan.

### What happens at night or when there’s no sun?

When it’s following your solar, ampee waits for spare sun and doesn’t buy grid power, except to bring a car that has dropped below 10% back up to that level. If you need a certain level by a certain time, departure charging tops the car up from the grid in the last 8 hours if solar hasn’t got there, and Overnight charges during your plan’s off-peak hours.

### Can I still charge right away when I need to?

Yes. Boost charges at full speed for 30 minutes, and “Charge now to a set %” charges at full speed to the level you pick. After that, ampee goes back to following your solar.

### Can I use it with more than one EV?

Yes. ampee shares the spare solar between your cars, and one plan covers up to 3 in the same home.

### How much can ampee save me?

It depends on your solar size, your driving and your prices. The calculator starts from typical prices where you are, and you can put in your own: use the [savings calculator](https://ampee.io/#calculator).

### Is changing the charge rate safe for the battery?

ampee works within EV’s supported charging controls. It adjusts current rather than forcing charging outside the car’s normal limits.

### Is my data safe?

Where a provider offers an official login with your consent, as Tesla does, ampee uses it. Some solar and monitor brands need your account login or an API key instead. The logins, keys and tokens we hold are encrypted at rest. ampee does not sell your personal or energy data, and you can delete your account and its data at any time. More on the [security page](https://ampee.io/security/).

### Where is ampee available?

ampee is set up for nearly every country. The exceptions are China, Cuba, Iran and North Korea. Live price feeds cover Australia (Amber) and the UK (Octopus Agile), and US utility rates can be looked up by ZIP code. Elsewhere you enter your own prices.

### How do I cancel?

Anytime, with no lock-in. Cancel where you subscribed: in Plan & billing on the web, or in your Apple or Google Play subscriptions. You keep charge control until the end of the period you paid for, and your dashboard and charging history stay free.

## More from ampee

- [Blog](https://ampee.io/blog/)
- [Guides](https://api.ampee.io/guides)
- [FAQ](https://api.ampee.io/faq)
- [About ampee](https://api.ampee.io/about)
- [Security](https://ampee.io/security/)
- Follow ampee: [YouTube](https://www.youtube.com/channel/UCx0sWiWxPe1uFBrGyN0pp4A), [Facebook](https://www.facebook.com/people/Ampee/61597774057856/), [Instagram](https://www.instagram.com/ampeellc/), [LinkedIn](https://www.linkedin.com/company/ampee)
- Contact: hello@ampee.io
