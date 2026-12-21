# Manual test checklist

About 40 minutes, by hand, before a release. The automated tests cover the logic and every screen's layout; this list checks what they cannot: a real browser, a real window, real touch and the three parts talking to each other.

**Set-up (5 min).** Start the server (`cd server && dotnet run`, http://localhost:5100: it serves the built designer too). Start the kiosk on the same computer (`cd kiosk_app && flutter run -d windows`, or `-d chrome`). Keep a browser's developer tools open on the designer, to see errors.

Tick each line. If a line fails, write down the window size, the language and what you saw.

## 1. Designer (12 min)

- [ ] The designs page opens. With no designs it says "No designs yet" and "Seven steps: brand, colours, welcome, menu, payment and receipt, the kiosk device, then publish."
- [ ] Stop the server and reload: the page says "The designs could not be listed." with **Try again**. Start the server again and press **Try again**: the list shows.
- [ ] Create a design from the Restaurant preset. The guided editor opens on "Step 1 of 7".
- [ ] Brand step: the kiosk's languages and "Language for each new customer" are there. Untick both languages: the field asks for at least one.
- [ ] Colours step: change the brand colour. The preview recolours at once, and the header says the design is not saved.
- [ ] Welcome step: upload a PNG logo and a short MP4. Both show in the preview. A text file renamed to `.png` is refused: "The file is not what its type says."
- [ ] Tap a part of the preview (a price, a button): its setting opens and flashes.
- [ ] Go back to the designs with unsaved changes: the dialog asks. **Save and leave** keeps them.
- [ ] **Check**: the panel lists what is missing, in plain words. Fix one and it leaves the list without a new check.
- [ ] Switch the designer to Arabic (ع): the layout turns right to left, digits are Arabic-Indic ("الخطوة ١ من ٧"), and no message stays in English.
- [ ] Download the design as a file, delete the design, and open the file again: it comes back with its pictures.

## 2. Kiosk, portrait (10 min)

- [ ] Staff: long-press the logo, enter PIN **1234**, **Load a design**, enter `http://localhost:5100`, **Show designs**, choose the design from section 1. The welcome shows its logo, colours and video.
- [ ] Order in English: Dine in, a burger, the add-ons pop-up (**No, thanks**), the cart ("1 item"), pay by card. The card pop-up counts down from 60; the demo reader approves; the confirmation shows an order number and then returns to the welcome.
- [ ] Switch to Arabic on the welcome, start an order, then **Start over**: the welcome is still in Arabic.
- [ ] Leave an order alone: "Still there?" comes, then the kiosk clears the order and returns to the starting language.
- [ ] Arabic menu: calories read "٦٦٠ سعرة", prices have the riyal sign on the left of the number.
- [ ] Staff → **Kiosk status**: the design's source, the devices and the card reader are listed. **Change PIN** twice the same: "The PIN is changed".
- [ ] Switch to the built-in Café design: choose a drink, a size, the steps, edit it from the cart ("2 drinks"), pay at the cashier.

## 3. Kiosk on a phone and wide screens (8 min)

Use the web build (or `-d chrome`) with the browser's device toolbar.

- [ ] 390×844: the welcome, then the menu. Tap **Drinks**, then **Desserts** quickly while the list still scrolls: the list goes to Desserts, and no other category lights up on the way.
- [ ] Drag the list while a category's scroll runs: it stops under the finger.
- [ ] Add items, open the cart sheet, change a quantity, **Cancel order** → **Keep ordering**, then cancel for real: back to the welcome, in the same language.
- [ ] Turn the phone on its side (844×390): every sheet's main button is on screen, and the order can be finished by touch only.
- [ ] 1440×900: the menu shows the cart panel beside it; the add-ons open as a dialog.
- [ ] `?lang=ar` in the address starts the demo in Arabic.

## 4. Server and files (5 min)

- [ ] Open http://localhost:5100 from another computer on the network: the designs can be read but not changed (a save is refused).
- [ ] A design whose file name is Arabic downloads under that name.
- [ ] Duplicate a design with pictures, then delete the copy: the original still shows its pictures.

**Last.** No errors in the designer's browser console, and nothing new in the server's log but the requests.
