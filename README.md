# RM MESSENGER server starter

1. Upload these three files to a **new GitHub repository**. Do not deploy the existing `poldar-v8` game repository as the messenger server.
2. On Render choose New + > Web Service and connect the new repository.
3. Runtime: Node; Build command: `npm install`; Start command: `npm start`.
4. Add environment variable `JWT_SECRET` with a long random secret (32+ random characters).
5. Deploy and test `/health` on your Render URL.

API:
- POST `/api/register` JSON: `{"username":"milad","password":"at-least-8-chars"}`
- POST `/api/login` with the same fields
- GET `/api/users/search?q=mi` with `Authorization: Bearer TOKEN`
- Socket.IO connection auth: `{token: TOKEN}`
- Emit `private_message` with `{to:"other_username",text:"Hello"}`

IMPORTANT: This is a prototype. Users and message history are stored in memory and are lost on server restart/redeploy. A persistent database and additional security protections are required before real public use. Never put JWT_SECRET in browser code.
