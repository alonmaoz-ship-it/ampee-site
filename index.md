# ampee: never waste sunlight again

The solar EV charging app.

ampee matches your EV's charge rate to excess home solar in real time, so NEM 3.0 export losses turn into miles instead of low-value grid credits. It is a phone app for iPhone and Android, built for EV and rooftop solar homes.

Source: https://ampee.io/ (page text last updated 2026-12-24)

- **No Powerwall required:** works with any solar setup, battery or none.
- **3-minute setup:** connect your EV and solar accounts, then go.
- **Free to start:** free dashboard and a 30-day free trial of solar charge control.

Download: [App Store](https://apps.apple.com/app/id6787160832) · [Google Play](https://play.google.com/store/apps/details?id=io.ampee.app)

## See ampee at work

A 25-second intro, a quick tour of the app, and one real sunny day. A real day of solar EV charging at our home, recorded by ampee on 18 July 2026 in 4-minute readings. The home battery fills first, then the car takes the spare solar: about 7 kW at midday, turned down when the house needs more. That day, 43 of the 68 kWh of solar went into the car (whole home, estimated from the readings).

- [ampee in 25 seconds](https://ampee.io/videos/charge-your-ev-with-your-own-sunshine/) (0:25)
- [A quick tour of the ampee app](https://ampee.io/videos/ampee-app-tour/) (1:20)
- [Charging an EV on surplus solar: one real day](https://ampee.io/videos/one-real-day-of-solar-ev-charging/) (1:49)

## Your solar is worth more in your EV than on the grid

In California, exported solar can earn roughly 2-8¢/kWh while retail power costs around 50-60¢/kWh at peak. Exporting unused solar instead of using it for EV charging, or pulling from the grid unnecessarily, can mean roughly $40-$60/month per EV in lost value (an illustrative range; your figure depends on your system, driving and rates). ampee solves for both.

## See what ampee could save you

Plug in your solar and driving habits for a personalized estimate of your monthly savings. The estimate uses your US ZIP code’s rates (California rates by default), your solar size, how many big appliances run in the day, each car’s weekly miles and days at home in daylight, and whether you have a home battery. It values each solar kWh your car uses at the gap between your import price and your export credit. [Savings calculator](https://api.ampee.io/savings-calculator).

## ampee reacts while your roof changes

With a Tesla, Fleet Telemetry lets ampee respond to charging changes as events. For every car, ampee works out your spare solar every 30 seconds and sets the charge current to match.

### Connect EV + solar

Link your EV and your solar data: Tesla Powerwall / Gateway, Fronius, Solis, GoodWe, SolaX, Sigenergy, AlphaESS, Growatt and Sungrow (Australia), Enphase and SolarEdge through a local bridge on your home network, Sense and Emporia Vue monitors, or Shelly and Home Assistant through ampee’s Push API.

### Monitor excess in real time

ampee watches production, home usage, and charging state so it knows when solar would otherwise leave the house.

### React every 30 seconds

The car ramps up when solar is abundant and backs off when clouds, appliances, or grid draw change the picture, as soon as your solar source reports it.

## Solar-aware charging without the battery buy-in

ampee is designed around existing solar households, not only the small slice that already paid for home storage.

- **Real-time Fleet Telemetry:** a Tesla reports its charging status as events, so ampee isn't waiting on slow polling loops to see what's happening at the car.
- **Multi-inverter support:** connect Tesla Powerwall / Gateway, Fronius, Solis, GoodWe, SolaX, Sigenergy, AlphaESS, Growatt and Sungrow (Australia), Enphase and SolarEdge through a local bridge on your home network, Sense and Emporia Vue monitors, or Shelly and Home Assistant through ampee’s Push API as your solar source.
- **Departure charging:** tell ampee when you need the car ready, then let solar do as much of the work as possible.
- **Automations and alerts:** set charging windows, such as an overnight top-up or no charging at peak prices, and get an evening heads-up when tomorrow looks cloudy.
- **Savings stats:** free in the app’s Stats tab: see solar kWh captured, export value avoided, and how much charging shifted into your roof's output.
- **Push notifications:** know when solar charging starts, pauses, catches a cloud bank, or finishes before departure.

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

## What solar EV owners ask first

### What will ampee cost?

Free, with no card: the Live dashboard (your solar, home use and charging), your charging history, and the Stats tab with your energy stats and solar savings. Active solar charge control is $6.99 USD a month per home (or $69.90 a year), with a 30-day free trial that needs no card, and that one price covers every EV in your home, up to 3 cars. Full pricing: https://api.ampee.io/pricing. To estimate your savings, use the [savings calculator](https://api.ampee.io/savings-calculator).

### Do I need a Powerwall?

No. That's the point: ampee allows solar-matched EV charging for solar households that do not necessarily have a home battery.

### Which solar systems are supported?

ampee supports Tesla Powerwall / Gateway, Fronius, Solis, GoodWe, SolaX, Sigenergy, AlphaESS, Growatt and Sungrow (Australia), Enphase and SolarEdge through a local bridge on your home network, Sense and Emporia Vue monitors, or Shelly and Home Assistant through ampee’s Push API as solar inputs. Solarman (Deye and others) is set up in the ampee web app. We stopped supporting the Enphase and SolarEdge cloud connections because their slow data made for a poor experience. The local bridge gives a much better one, and it runs on any computer at home that stays on. ampee support sets up the SolarEdge one with you. You don’t need a whole-home consumption meter or CT clamp: if your inverter reports production only, you pick your typical home use during setup and ampee leaves that much solar for the house. A Powerwall gateway, Sense, Emporia Vue or an inverter with its own consumption meter gives ampee live home use instead. For the car, Tesla owners connect their Tesla account; other EVs need an OCPP 1.6 or 1.6J smart charger. The current list is at https://api.ampee.io/integrations.

### Is changing the charge rate safe for the battery?

ampee works within the EV's supported charging controls. It adjusts current rather than forcing charging outside the car's normal limits.

## More from ampee

- [Blog](https://ampee.io/blog/)
- [Guides](https://api.ampee.io/guides)
- [FAQ](https://api.ampee.io/faq)
- [About ampee](https://api.ampee.io/about)
- [Security](https://ampee.io/security/)
- Follow ampee: [YouTube](https://www.youtube.com/channel/UCx0sWiWxPe1uFBrGyN0pp4A), [Facebook](https://www.facebook.com/people/Ampee/61597774057856/), [Instagram](https://www.instagram.com/ampeellc/), [LinkedIn](https://www.linkedin.com/company/ampee)
- Contact: hello@ampee.io
