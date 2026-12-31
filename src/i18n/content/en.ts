import type { AllergenId, DrinkId } from '../allergens';

/**
 * English site copy. Visual-first: short lines only — imagery carries the
 * site. `en` is the canonical shape; `es.ts` must mirror it exactly.
 * No prices here, ever — prices come from the live Square catalog.
 *
 * Which allergens apply to which drink is *not* here: that lives in
 * `../allergens.ts`, shared by both locales. Only the labels are translated.
 */
export const en = {
  meta: {
    title: 'Easy Beans Coffee · San Pedro de Alcántara',
    description:
      'Specialty coffee, matcha and healthy drinks at Calle Pizarro 8, San Pedro de Alcántara. Order ahead, collect at the counter.',
  },
  nav: {
    menu: 'Menu',
    order: 'Order',
    shop: 'Shop',
    story: 'About',
    findUs: 'Visit',
    club: 'Coffee club',
    orderCta: 'Order for collection',
    account: 'Account',
    jobs: 'Jobs',
  },
  /** The launch bar above the header. Opens the same subscribe modal as the popup. */
  banner: {
    text: 'Subscribe: 10% off our online shop when it opens.',
    cta: 'Subscribe',
  },
  video: {
    headline: 'From first grind to last sip.',
    body: 'Come for the coffee, stay for the terrace.',
    label: 'A normal day at Easy Beans: counter, grinder and terrace',
  },
  hero: {
    headline: 'Fresh. Sealed. Yours.',
    /** The headline as it is set: one phrase per line. */
    lines: ['Fresh.', 'Sealed.', 'Yours.'],
    sub: 'Order online, skip the queue and collect at the counter.',
    ctaOrder: 'Order for collection',
    ctaMenu: 'See the menu',
    ctaFind: 'Find the café',
    /** Names the hero film for screen readers. */
    filmLabel: 'An Easy Beans drink being made, from powder to sealed can',
  },
  /** The live line under the hero, built from the Google Maps hours and rating. */
  status: {
    openUntil: 'Open until {time}',
    opensAt: 'Closed. We open {when}',
    rating: '{rating} on Google',
  },
  story: {
    title: 'About us',
    headline: 'An idea born in Ireland, and brought to life in San Pedro.',
    body: 'Irish-owned specialty café in San Pedro de Alcántara.',
    paragraphs: [
      'Irish hospitality, Spanish sunshine, and a menu worth coming back for.',
    ],
    photoAlt: 'The Easy Beans terrace on Calle Pizarro',
  },
  can: {
    line: 'Fresh. Sealed. Yours. Any cold drink, canned at the counter.',
    alt: 'An iced latte in an Easy Beans can, held on the terrace',
  },
  /** Names for the allergen table on the menu page. */
  education: {
    items: [
      { id: 'coffee', name: 'Coffee' },
      { id: 'matcha', name: 'Matcha' },
      { id: 'ube', name: 'Ube' },
      { id: 'acai', name: 'Açaí' },
      { id: 'chai', name: 'Chai' },
    ] as { id: DrinkId; name: string }[],
  },
  allergens: {
    title: 'Allergens',
    contains: 'Contains',
    none: 'No listed allergens',
    labels: {
      gluten: 'Gluten',
      milk: 'Milk',
      egg: 'Egg',
      nuts: 'Nuts',
      soy: 'Soy',
    } as Record<AllergenId, string>,
    note: 'Standard serve. Oat, soy and lactose-free milk are always available. The full allergen list is at the counter.',
  },
  social: {
    handle: '@easy.beans.coffee',
    more: 'More on Instagram',
    tiktokHandle: '@easybeanscoffee',
    instagram: 'Instagram',
    tiktok: 'TikTok',
    viewPost: 'Open the post',
    /** Alt text for our own photos, shown until Instagram is connected. */
    captions: ['Strawberry matcha, sealed', 'Açaí bowl', 'Ube latte', 'On the terrace'],
  },
  reviews: {
    count: 'reviews on Google',
    read: 'Read reviews',
    write: 'Write a review',
  },
  location: {
    label: 'Collection point',
    title: 'Calle Pizarro 8',
    town: '29670 San Pedro de Alcántara',
    address: 'C. Pizarro 8, 29670 San Pedro de Alcántara, Málaga',
    directions: 'Get directions',
    whatsapp: 'WhatsApp',
    amenities: ['Dogs welcome', 'Wifi', 'Terrace'],
    photoAlt: 'The terrace on Calle Pizarro',
  },
  shop: {
    eyebrow: 'The shop',
    headline: 'Take it home.',
    body: 'Coffee beans, matcha and chai. Order online, collect at Calle Pizarro 8.',
    collectNote: 'Collect at the counter, Calle Pizarro 8. No shipping yet.',
    soonTitle: 'Coming soon.',
    comingSoon: 'We will email you when the shop opens.',
    soonCta: 'Notify me',
    soonDone: 'We will let you know when it opens.',
    categories: {
      beans: {
        name: 'Coffee beans',
        tagline: 'One bean, two roasts',
        blurb: 'Both Brazilian, both Mogiana — one roasted by hand in Dublin, one here in Málaga.',
      },
      matchaChai: {
        name: 'Matcha & chai',
        tagline: 'Whisked and brewed, not mixed',
        blurb: 'Ceremonial grade matcha, and the chai blend we brew in-house.',
      },
      bundles: {
        name: 'Gift sets',
        tagline: 'Both roasts, one box',
        blurb: 'Put together for people who cannot decide, and for people buying for someone else.',
      },
    },
    badges: {
      new: 'New',
      limited: 'Limited edition',
      pick: "Barista's pick",
    },
    card: {
      add: 'Add to cart',
      adding: 'Adding…',
      added: 'Added',
      soldOut: 'Sold out',
      from: 'From',
      save: 'Save',
      was: 'Was',
    },
    product: {
      grind: 'Grind',
      size: 'Size',
      quantity: 'Quantity',
      add: 'Add to cart',
      description: 'Description',
      sourcing: 'Sourcing',
      brewing: 'How to brew',
      collection: 'Collection',
      related: 'Goes well with',
      back: 'Back to the shop',
    },
    all: 'Shop all',
    featured: 'What we would take home',
    placeholderNotice:
      'Preview only — these are sample products. Real stock and prices appear here as soon as they are added to Square, and ordering switches on then.',
    empty: 'Nothing in this collection yet.',
    unavailable: 'The shop is loading — or catching its breath. Try again shortly.',
    faqTitle: 'Questions',
    faq: [
      {
        q: 'How do I get my order?',
        a: 'Collect it at the counter, C. Pizarro 8. You will get a text when it is ready. We do not ship yet.',
      },
      {
        q: 'Which roast should I buy?',
        a: 'The dark Dublin roast is deeper and rounder — it is our espresso base. The light Málaga roast is brighter and sweeter, and what we use for filter and iced coffee.',
      },
      {
        q: 'Whole bean or ground?',
        a: 'Whole bean keeps far longer. If you would rather we grind it, tell us what you brew on and we will set it right.',
      },
      {
        q: 'How long do the beans stay good?',
        a: 'Best within a month of the roast date on the bag. Keep them sealed, dry and out of the sun — not in the freezer.',
      },
      {
        q: 'Is the matcha really ceremonial grade?',
        a: 'Yes — stone-ground, and the same tin we whisk from behind the counter.',
      },
    ],
  },
  /** The email field's own words, wherever an email signup appears (the shop's coming-soon form). */
  newsletter: {
    emailLabel: 'Email',
    placeholder: 'you@example.com',
  },
  popup: {
    headline: '10% off our online shop',
    body: 'For 6 months from launch, when you subscribe.',
    interestsLabel: 'I want to hear about',
    /** Pill labels — two words max so they sit on one line. Keys mirror `INTEREST_KEYS`; only shown while the Business Agent's topics can't be read. */
    interests: {
      coffee: 'Coffee',
      events: 'Events',
      offers: 'Offers',
      dropshipping: 'Dropshipping',
    },
    allInterests: 'All',
    emailLabel: 'Your email',
    phoneLabel: 'Phone (optional)',
    cta: 'Subscribe',
    dismiss: 'No thanks',
    close: 'Close',
    done: 'You are on the list.',
    invalidEmail: 'Enter a valid email.',
    invalidPhone: 'Enter a valid phone number, or leave it empty.',
    codeLabel: 'Your code',
    codeNote: 'Emailed to you as well. 10% off the online shop for 6 months from launch.',
  },
  /** The /account page: Supabase Auth sign-in, then the customer's own details. */
  account: {
    title: 'Account',
    eyebrow: 'Your account',
    signInHeadline: 'Sign in',
    signInBody: 'Your details and your orders, in one place.',
    emailLabel: 'Your email',
    passwordLabel: 'Password',
    signIn: 'Sign in',
    signUpHeadline: 'Create your account',
    signUpBody: 'One account for your details and orders.',
    signUp: 'Create account',
    passwordHint: 'At least 8 characters.',
    google: 'Continue with Google',
    or: 'or',
    noAccount: 'New here? Create an account',
    haveAccount: 'Already have an account? Sign in',
    forgot: 'Forgot your password?',
    backToSignIn: 'Back to sign in',
    forgotHeadline: 'Reset your password',
    forgotBody: 'We email you a link to set a new one.',
    sendReset: 'Email me a reset link',
    resetSent: 'Check your inbox — the link is on its way.',
    resetHeadline: 'Set a new password',
    newPasswordLabel: 'New password',
    resetSave: 'Save password',
    resetDone: 'Password updated.',
    checkEmailHeadline: 'Confirm your email',
    checkEmailBody: 'We sent a confirmation link to {email}. Click it and you are in.',
    invalidEmail: 'Enter a valid email.',
    invalidPassword: 'At least 8 characters.',
    badCredentials: 'Wrong email or password.',
    emailNotConfirmed: 'Confirm your email first — the link is in your inbox.',
    accountExists: 'That email already has an account — sign in instead.',
    authFailed: 'Sign-in did not work just now. Try again.',
    unavailable: 'Accounts are not switched on yet. Back soon.',
    profileHeadline: 'Your details',
    profileBody: 'Stored with Square, our till and shop system. Yours to change or delete any time.',
    givenName: 'First name',
    familyName: 'Last name',
    emailField: 'Email',
    emailManaged: 'Your sign-in email. Ask us at the counter to change it.',
    phone: 'Phone',
    save: 'Save changes',
    saved: 'Saved.',
    invalidPhone: 'Enter a valid phone number, or leave it empty.',
    signOut: 'Sign out',
    /**
     * The coffee club card, from the Business Agent: the member's pass (this
     * week's coffee and the barcode they show at the counter) or how to join.
     */
    clubReady: 'This week’s coffee is ready.',
    clubLeft: '{left} of {n} coffees left this week.',
    clubHadOne: 'This week’s coffee: had. The next one’s yours on Monday.',
    clubHadAll: 'All {n} coffees had this week. More on Monday.',
    clubPaymentFailed: 'Your last payment didn’t go through, so your coffees are on hold. Pay it to keep them coming.',
    /** A sign-up whose first payment never went through: not a member yet, and the way to try again. */
    clubFirstFailedTitle: 'Your payment didn’t go through',
    clubFirstFailed: 'So you’re not in the club yet. Try again, with the same card or another one.',
    clubTryAgain: 'Try again',
    clubPayNow: 'Pay now',
    clubPayByEmail: 'Use the payment link in Square’s email, or ask us at the counter.',
    clubPaused: 'Your membership is paused.',
    clubStarts: 'Starts {date}.',
    clubEnds: 'Ends {date}.',
    clubKept: 'Your pass still works. We couldn’t check today’s coffee just now.',
    clubShow: 'Show this at the counter when you order.',
    clubCode: 'Member code',
    /** Above their name on the pass. */
    clubMember: 'Member',
    /** Apple's own wording for the button that adds the pass to Wallet. */
    clubAddToWallet: 'Add to Apple Wallet',
    clubBarcode: 'Barcode for member code {code}',
    clubOne: 'A coffee a week',
    clubMany: '{n} coffees a week',
    /** One a day: what it gives, and today's coffee on the pass ("{hours}": " (9:00–11:00)", or nothing). */
    clubDaily: 'A coffee a day{hours}',
    clubDailyReady: 'Today’s coffee is ready{hours}.',
    clubDailyHad: 'Today’s coffee: had. The next one’s yours tomorrow.',
    /** So many a day: what it gives, and what's left today. */
    clubDailyMany: '{n} coffees a day{hours}',
    clubDailyLeft: '{left} of {n} coffees left today{hours}.',
    clubDailyHadAll: 'All {n} coffees had today. More tomorrow.',
    /** So many a month (the calendar month): what it gives, and what's left this month. */
    clubMonthly: 'A coffee a month{hours}',
    clubMonthlyMany: '{n} coffees a month{hours}',
    clubMonthlyReady: 'This month’s coffee is ready{hours}.',
    clubMonthlyLeft: '{left} of {n} coffees left this month{hours}.',
    clubMonthlyHad: 'This month’s coffee: had. The next one’s yours on the 1st.',
    clubMonthlyHadAll: 'All {n} coffees had this month. More on the 1st.',
    /** Unlimited coffees: "{hours}" is " (9:00–11:00)", or nothing. */
    clubUnlimited: 'Unlimited coffees{hours}',
    clubUnlimitedReady: 'Your free coffee is ready{hours}, one per order.',
    clubJoinBody: '{coffees} for {price} a month. Join on Square’s secure checkout, cancel any time.',
    /** Back from the checkout, while the pass is on its way. */
    clubWelcome: 'Welcome to the club',
    clubSettingUp: 'Setting up your membership…',
    clubSlow: 'This is taking longer than usual. Your pass will show here: refresh in a few minutes, or ask us at the counter.',
    /** The order list, and the line above sign-in when the cart sent them here. */
    forOrderHint: 'Sign in or create an account to place your collection order — your cart is waiting.',
    forClubHint: 'Sign in or create an account to join the coffee club. Then it’s on to checkout.',
    ordersHeadline: 'Previous orders',
    reorder: 'Reorder',
    reorderFailed: 'Could not reorder just now. Please try again.',
    reorderMissing: 'Not available right now: {items}.',
    ordersView: 'View',
    /** Cancelling the club, just above deleting the account. */
    clubCancelHeadline: 'Coffee club membership',
    clubCancelBody: 'Cancel and you won’t be charged for another month. Your membership runs to the end of the month already billed.',
    clubCancel: 'Cancel my membership',
    clubCancelAsk: 'Cancel your coffee club membership?',
    clubCancelConfirm: 'Yes, cancel it',
    clubCancelKeep: 'Keep my membership',
    clubCancelledUntil: 'Your membership is cancelled. It runs until {date}, and you won’t be charged for another month.',
    clubCancelled: 'Your membership is cancelled. You won’t be charged for another month.',
    clubCancelFailed: 'We couldn’t cancel it just now. Try again in a moment, or ask us at the counter.',
    deleteHeadline: 'Delete account',
    deleteBody:
      'Removes your details and newsletter signup for good. Completed orders stay in the books — the tax office insists.',
    delete: 'Delete my account',
    deleteAskTitle: 'Are you sure you want to delete your account?',
    deleteAsk: 'Your details and newsletter signup are removed for good — this cannot be undone.',
    /** Added when a cancelled membership is still running. */
    deleteAskClub: 'You’ll also lose your coffee club pass and any coffees left on it.',
    /** With a membership that isn't cancelled, the account can't be deleted. */
    deleteBlockedTitle: 'Cancel your coffee club membership first',
    deleteBlocked: 'You have an active coffee club membership, so your account can’t be deleted yet. Cancel your membership, then delete your account.',
    deleteBlockedOk: 'OK',
    deleteConfirm: 'Yes, delete everything',
    deleteKeep: 'Keep my account',
    deleted: 'All gone. You are signed out — see you at the counter.',
  },
  /**
   * Selling the coffee club: its page and the header button. The name, price,
   * coffees a week and drink limit all come from the Business Agent.
   */
  club: {
    eyebrow: 'Your weekly coffee',
    metaDescription: 'A coffee on us every week, for one monthly price. Join the Easy Beans coffee club.',
    offerOne: '1 coffee a week for {price} a month',
    offerMany: '{n} coffees a week for {price} a month',
    /** One a day. A club with set times gets a star after the line, and the times in the small print (anyCoffeeAt). */
    offerDaily: '1 coffee a day for {price} a month',
    offerDailyMany: '{n} coffees a day for {price} a month',
    /** So many a month: the calendar month. */
    offerMonthly: '1 coffee a month for {price} a month',
    offerMonthlyMany: '{n} coffees a month for {price} a month',
    /** As many as they like at the times (in the small print), one per order. */
    offerUnlimited: 'Unlimited coffees for {price} a month',
    stepsTitle: 'How it works',
    steps: [
      { title: 'Join', body: 'Sign in here and pay.' },
      { title: 'Show your pass', body: 'At the counter, show your pass or just give your name.' },
      /** "{hours}", here and in the lines below: ", from" and the times on their own line for a club with set times, or nothing. */
      { title: 'Enjoy', body: 'Your coffee’s free, once a week{hours}.' },
    ],
    /** Replaces the last step's line when the club is worth more than one a week. */
    freeFrom: ', from',
    freeMany: 'Your coffee’s free, {n} times a week{hours}.',
    freeUnlimited: 'Your coffee’s free whenever you come in{hours}, one per order.',
    freeDaily: 'Your coffee’s free, once a day{hours}.',
    /** The eyebrow and the search description, for a club of one a day. */
    eyebrowDaily: 'Your daily coffee',
    metaDescriptionDaily: 'A coffee on us every day, for one monthly price. Join the Easy Beans coffee club.',
    /** So many a day, or a month: the last step's line, the eyebrow and the search description. */
    freeDailyMany: 'Your coffee’s free, {n} times a day{hours}.',
    freeMonthly: 'Your coffee’s free, once a month{hours}.',
    freeMonthlyMany: 'Your coffee’s free, {n} times a month{hours}.',
    eyebrowMonthly: 'Your monthly coffee',
    metaDescriptionMonthly: 'Coffee on us every month, for one monthly price. Join the Easy Beans coffee club.',
    /** The small print under the button: what the free coffee can be; with set times, the footnote to the offer's star ("{hours}": "9:00–10:30"). */
    anyCoffee: 'Any coffee.',
    anyCoffeeAt: '*Any coffee, {hours}.',
    /** With other times at weekends: the line above them, one for the weekdays and one for the weekend. */
    anyCoffeeTimes: '*Any coffee:',
    cancel: 'Cancel any time.',
    join: 'Join the club',
    /** The header's club button for someone who's already a member: to their pass. */
    mine: 'My club',
    joining: 'Opening checkout…',
    closed: 'Not taking new members right now.',
    member: 'You’re already a member.',
    seePass: 'See your pass',
    /** Joining again after a first payment that didn't go through: that payment to try again instead. */
    owed: 'Your first payment didn’t go through, so you’re not in the club yet.',
    tryAgain: 'Try again',
    payByEmail: 'Use the payment link in Square’s email, or ask us at the counter.',
    failed: 'We couldn’t open the checkout just now. Try again in a moment, or ask us at the counter.',
    unavailable: 'The coffee club isn’t available right now.',
    unavailableBody: 'Pop in and ask us at the counter.',
    unavailableCta: 'See the menu',
    photoAlt: 'A takeaway cappuccino from Easy Beans',
  },
  cookies: {
    title: 'Cookies',
    ask: 'Can we use Google Analytics cookies to see how people use the site and make it better?',
    more: 'About our cookies',
    yes: 'Accept',
    no: 'Decline',
    change: 'Change my answer',
  },
  footer: {
    hoursTitle: 'Opening hours',
    /** Fallback only: the live hours come from the Business Agent. */
    hours: [
      { label: 'Mon – Fri', value: '8:00 – 15:00' },
      { label: 'Saturday', value: '9:00 – 15:00' },
      { label: 'Sunday', value: 'Closed' },
    ],
    closed: 'Closed',
    closedOn: 'Closed {dates}',
    /** A break in the day, between two opening times. */
    breakNote: 'Closed {time}',
    allDay: 'Open 24 h',
    contactTitle: 'Contact',
    rights: '© 2026 Easy Beans Coffee',
  },
  /** The menu page (/menu): the café's menu laid out like the printed one. */
  menuSheet: {
    title: 'Menu',
    metaDescription:
      'The Easy Beans Coffee menu: specialty coffee, matcha, smoothies, fresh bakes, crêpes, pancakes and tostadas, with today’s prices and allergens.',
    allergyNote: 'Please tell our team about any allergies or dietary requirements.',
    orderLine: 'Want it ready when you get here?',
    orderCta: 'Order for collection',
    jump: 'Parts of the menu',
    hot: 'hot',
    iced: 'iced',
    /** "With milk +€0.20", for a list kept for one item. */
    with: 'With',
    canIt: { title: 'Can it!', text: 'Any iced drink in a can,', strong: 'at no extra cost.' },
    soldOut: 'Sold out today',
    allergens: 'Allergens',
    /** An extra that costs nothing in a list where the rest do: "Bread (free)". */
    free: 'free',
  },
  menuPage: {
    eyebrow: 'The menu',
    headline: 'Made the same way, every time.',
    /**
     * The drink studio. One screen, one drink, every choice on it — see
     * features/menu for the model behind these labels.
     */
    studio: {
      eyebrow: 'What are we making?',
      groupLabel: 'Drinks or food',
      sectionLabel: 'Part of the menu',
      drinkLabel: 'Choose a drink',
      swipe: 'Swipe',
      tempLabel: 'Temperature',
      hot: 'Hot',
      iced: 'Iced',
      serveLabel: 'How you take it',
      /** A coffee bag's facts, as labelled rows instead of a paragraph. */
      bagFacts: {
        label: 'About this coffee',
        size: 'Bag',
        roast: 'Roast',
        origin: 'Origin',
        notes: 'Tasting notes',
        tip: 'Tip',
      },
      sitIn: 'Sit in',
      takeaway: 'Takeaway',
      can: 'In a can',
      canNote: 'Poured into a can at the counter — same drink, same price.',
      pickLabel: 'Which one',
      none: 'None',
      prevDrink: 'Previous drink',
      nextDrink: 'Next drink',
      scrollBack: 'Scroll back',
      scrollAhead: 'Scroll for more',
      chooseMore: 'Choose {n} more',
      /** Screen-reader only: the + and − beside each type in a deal. */
      oneMore: 'One more {name}',
      oneFewer: 'One fewer {name}',
      showMore: 'Show more',
      showLess: 'Show less',
      comingSoon: 'Coming soon',
      price: 'Price',
      ready: 'Ready in',
      readyMinutes: '{min} min',
      priceUnknown: 'Ask at the counter',
      add: 'Add to order',
      added: 'Added',
      quantityLabel: 'How many',
      soldOut: 'Sold out today',
      stalePrices: 'Prices last checked {day}.',
      photoSoon: 'Photograph coming soon',
      /** Screen-reader only: names the shot without describing the drink twice. */
      photoAlt: '{drink}, {serve}',
    },
  },
  order: {
    title: 'Order for collection',
    subtitle: 'Pay online. Skip the queue. Collect at the counter.',
    cart: 'Your order',
    emptyCart: 'Nothing here yet.',
    add: 'Add',
    edit: 'Edit',
    remove: 'Remove',
    required: 'Required',
    optional: 'Optional',
    quantity: 'Quantity',
    checkout: 'Pay with Square',
    pickupTitle: 'Collection',
    pickupNow: 'Collect at the counter, today',
    pickupReadyIn: 'Ready in about {min} min',
    pickupReadyNow: 'Ready as soon as you arrive',
    nameLabel: 'Name for the order',
    /** Orders go on an account, so the receipt goes to its sign-in email. */
    receiptTo: 'Receipt to {email}',
    noteLabel: 'Note for the counter',
    signInTitle: 'Sign in to order',
    signInBody: 'Collection orders are saved to your account, so you can follow them and find them later.',
    signInCta: 'Sign in or create an account',
    accountsDown: 'Online orders need an account, and accounts are not available right now. Order at the counter instead.',
    total: 'Total',
    subtotal: 'Subtotal',
    closedNow: 'Online orders are closed right now. We stop taking them {min} minutes before closing.',
    reopensAt: 'Online orders open again {when}.',
    itemCount: '{n} items',
    itemCountOne: '1 item',
    confirmedTitle: 'Order confirmed. Remember to collect your order at the counter.',
    confirmingPayment: 'We are confirming your payment…',
    readyTitle: 'Your order is ready. Please collect it at the counter.',
    statusLink: 'View order status',
    orderNumber: 'Order number',
    amountPaid: 'Amount paid',
    pickupTime: 'Estimated pickup',
    status: {
      awaiting_payment: 'Payment confirmation pending',
      confirmed: 'Order received',
      preparing: 'Your order is being prepared',
      ready: 'Your order is ready',
      collected: 'Order collected',
      cancelled: 'Order cancelled',
      failed: 'Payment failed',
    },
  },
  errors: {
    generic: 'Something went wrong. Please try again.',
    cartChanged: 'The menu changed while you were ordering. Please review your items.',
    closed: 'That time is outside our opening hours.',
  },
};

export type SiteContent = typeof en;
