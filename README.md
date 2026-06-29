# SmartCart
### Shop smarter, not harder
This is my senior undergrad project, in brief, SmartCart is a unified shopping system developed to solve consumer problems such as: overspending, forgetting needed items, buying unnecessary things, checking allergens manually, and they do not have a way to track their spending in general. Sure you can track and budget through your bank account for example but it is general and it does not include all the cool features the SmartCart app has.

### The SmartCart mobile app contains these features:
      - Creating a shopping list (the list can be modified, it also shows if an item contains an allergy you previously listed in the app)
      - Viewing your shopping list history
      - Add your budget
      - Check budget history 
      - Choose allergens if applicable
      - View purchase history
      - View analysis of purchases over time

### The SmartCart shopping cart app contains this features:
      - Your shopping list that has been transferred from the mobile app
      - Shopping list filters based on "all, scanned, and unscanned items"
      - Items in cart total
      - Budget warning sign when budget exceeds
      
### Tech used:
    - SmartCart mobile app frontend: React Native + Expo
    - Backend: Python Flask
    - Database: MySQL
    - SmartCart shopping cart system frontend: Python Tkinter
    - Hardware: Raspberry Pi + Touchscreen + USB Barcode Scanner
    - Security: JWT Authentication, bcrypt Password Hashing
    - Local Storage(mobile app): AsyncStorage
    - Communication(Pairing): REST API, Wi-Fi, Bluetooth


While some companies like amazon have already developed their own smart shopping system, my system eliminates and includes multiple things that other smart systems do or don't have. SmartCart can be employed anywhere even in small grocery stores because it is sustainable and inexpensive to develop, it is generalized and not specific to one singular market, you can use the application on its own for most things even if the shopping cart system wasn't around, it is safe and does not share data anywhere, almost everything is saved locally, and overall it directly addresses the top issues consumers have while grocery shopping instead of just being a simple barcode scanner with a screen on a shopping cart.

