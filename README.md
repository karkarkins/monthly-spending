# Monthly spending

A simple budgeting app. Open it and see this month's transactions, already sorted into categories, with a pie chart, a comparison with last month, search and filters.

Your data stays with you. There is no account to create, and nothing is sent to whoever shared this with you.

There are two ways to use it. **Start with the first one.** You can always do the second later.

| | 1. Use a file from your bank | 2. Link your bank |
|---|---|---|
| Setup time | A few minutes | Longer, and Plaid may take a few days to approve you |
| Install anything? | No | Yes, Node.js (free) |
| New transactions | You download a file and import it | Arrive by themselves when you open the app |
| Balance history | No | Yes |
| Works on a phone | Yes | No, only on the computer you set it up on |

## 1. Use a file from your bank

1. Open **https://karkarkins.github.io/monthly-spending/**. You will see example transactions.
   If that page doesn't open, click the green **Code** button at the top of this page, choose **Download ZIP**, unzip it, and double-click `index.html`.
2. Sign in to your bank's website, open your account, and look for **Download** or **Export** near the transactions. Choose **CSV**.
3. In the app, click **Import from bank** and choose that file.
4. Anything marked **Needs a category** is waiting for you. Pick one, and the app offers to do the same for every transaction from that place.

Next month, download a new file and import it. Overlapping dates are fine, because transactions from the same kind of file are not added twice.

**Good to know:** your transactions are saved in the browser you used. Another browser or your phone starts empty, a private window forgets everything, and clearing your browser's site data erases it. If you double-click `index.html`, keep the folder in the same place.

## 2. Link your bank

This uses [Plaid](https://plaid.com), a service that connects apps to banks. You need your own free Plaid account, because the app runs only on your computer. Plaid's [Trial plan](https://support.plaid.com/hc/en-us/articles/39994173227159-What-is-the-Plaid-Trial-plan) is for people in the US or Canada. The app is set up for US banks.

**Get your Plaid keys**

1. Sign up at [dashboard.plaid.com/signup](https://dashboard.plaid.com/signup) and apply for the free **Trial plan**. Plaid checks your identity. Most people are approved automatically, and some wait 2 to 3 business days.
2. In the Plaid dashboard, open **Developers**, then **Keys**. You need the **client ID** and the **Production** secret. The Sandbox secret will not work.

**Start the app**

1. Install the version marked **LTS** from [nodejs.org](https://nodejs.org).
2. On this page, click the green **Code** button, choose **Download ZIP**, and unzip it somewhere you'll keep it, such as Documents.
3. Start it:
   - **Windows:** double-click `start-windows.bat`. If Windows warns you about it, click **More info**, then **Run anyway**.
   - **Mac:** open the **Terminal** app, type `node ` with a space after it, drag the file `server.js` into the window, and press Return.
   - **Linux:** run `node server.js` in the folder.
4. The app opens in your browser at http://localhost:4321. Leave the black window or Terminal open while you use it.

**Connect**

1. In the app, click **Bank connection**, paste your two keys, and click **Save keys**.
2. Click **Link a bank** and sign in to your bank on the page that opens.
3. Go back to the app. Up to a year of transactions appears, usually within a minute or two.

After that, just start the app the same way. It checks for new transactions when you open it, if it hasn't in the last 12 hours. **Update now** in Bank connection checks right away.

**Good to know**

- Plaid's free plan allows **10 bank connections in total, ever**. Removing one doesn't give it back. If your bank asks you to sign in again, use **Sign in again** instead of linking it as new.
- To add another account at the same bank, use **Change shared accounts**.
- If you imported files in this copy of the app before linking the same account, those transactions will show up twice. Link first, or start with a fresh folder.

## Keeping your information safe

- With option 2, everything private is in the `my-data` folder: your transactions, your Plaid keys and your bank connection. **Never send that folder to anyone or upload it.** To share the app, share the link to this page.
- The app can read transactions and balances. It has no way to move money.
- Don't share your Plaid keys, and don't use someone else's.

## If something goes wrong

- **"Plaid didn't accept those keys"**: copy both again, and make sure the secret is the **Production** one.
- **The app says money in and out look swapped**: tick or untick that box in the import window until the amounts look right.
- **"This doesn't look like a transaction file"**: choose CSV, not PDF, QuickBooks or Excel, when you download from your bank.
- **To get a newer version of the app**: download the ZIP again and move your `my-data` folder into the new folder.

## What's in here

`index.html`, `app.js` and `logic.js` are the app. `store.js` saves your data. `server.js` and `bank.js` are used only when you link a bank. There are no other packages to install.
