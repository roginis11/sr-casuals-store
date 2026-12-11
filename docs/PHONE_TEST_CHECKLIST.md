# Phone test checklist - 2D designer

Do this on your Android phone in Chrome, with the site running (Termux preview or the deployed site). Log in as a customer first. You need one product marked *Customizable* with at least one size in stock.
Write PASS or FAIL beside each line and send me the FAILs with what you saw.

**Loading**
1. Open the product, tap *Customize this T-shirt*. The T-shirt picture with a dashed box appears within a few seconds. (If you see "The design editor could not be loaded": FAIL - send me the message and tell me if you are online.)
2. The shirt, the dashed box and the canvas line up (the dashed box sits on the chest, not off to one side).
3. No sideways scrolling; you can scroll the page by swiping on the controls below the shirt and on the grey area beside the shirt.

**Text**
4. Type a word, tap *Add text*. It appears in the dashed box.
5. Drag it with one finger. It moves smoothly.
6. Drag a corner handle: it grows/shrinks. Drag the round handle at the top: it rotates. (Handles are big enough for your finger.)
7. With the text selected, change the font, size, colour, Bold and Italic boxes. The text on the shirt changes.
8. Double-tap the text to edit it on the shirt: keyboard opens, text changes. (If it jumps position: note it.)

**Image**
9. Tap *Add image / logo*, choose a photo or logo. It appears inside the dashed box and can be moved, resized and rotated.
10. Choose a GIF or a file over 5 MB: a clear error message appears and nothing is added.
11. Add a big photo (e.g. 4000 px): it is added without the page freezing.

**Print area**
12. Drag an object so part of it is outside the dashed box: the outside part disappears (it will not be printed).

**Colour, size, price**
13. Tap each shirt colour: the shirt colour changes, the design stays.
14. Choose a size and change the quantity: the price lines update (T-shirt + customization charge = each; total).

**Cart and order**
15. Tap *Add to cart* with nothing on the shirt: message "Add some text or an image first".
16. Add a real design, choose size, *Add to cart*: "Added to your cart".
17. Open the cart: your design preview picture is shown and the price includes the customization charge.
18. Check out (COD). In *My orders* > *View items* the preview shows.
19. As admin, Admin > Orders > open the order: you see the preview, the text details and a *Download artwork* button for images.

**Delete / reset**
20. *Delete selected* removes only the selected item. *Clear design* asks first. *Reset* clears everything and goes back to the first colour.

Known limits (not bugs): front side only; no undo/redo; two images maximum; images are shrunk (about 1000 px, 220 KB).
