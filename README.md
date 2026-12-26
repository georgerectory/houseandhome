# House & Home

A home operating system for one household, built from scratch and owned
by the people who live with it. It finds a house, plans and costs its
renovation, then runs the home: the drawn house with every light, lock
and meter on it, shopping, recipes, jobs, calendar, birthdays, bills,
energy and security.

**The code is public. The household is not.** Real data is in a private
database, or on a computer in the house. What you see without signing in
is an invented household in an invented house, and says so.

## Try it

    npm install
    npm start          # the example house, at http://localhost:8080

`npm start` is the house's own computer running the example. Nothing is
installed or built: `app/` is what the browser runs.

## Work on it

    npm test           # every check at once, about two minutes
    npm run ship       # check this commit in a clean copy, then push it
    npm run look -- '#/house' phone dark out.png

`CLAUDE.md` has the rules, `docs/ARCHITECTURE.md` the shape,
`docs/PLAN.md` the reasons, `docs/DEVICES.md` what to buy and avoid, and
`app/README.md` how a screen is made. It is maintained by Claude.
