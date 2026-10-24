 
## Admin account setup

The admin login uses the `/api/admin/login` endpoint and an account in the
`User` collection with `role: "admin"`. The server can migrate existing
accounts from the legacy `Admin` collection, preserving their password hashes.
To create a new first admin when there are no legacy admin accounts, configure
these values in `server/.env`:

```env
MONGO_URI=<your MongoDB connection string>
JWT_SECRET=<your server JWT signing secret>
ADMIN_NAME=<admin account name>
ADMIN_EMAIL=<admin email>
ADMIN_PASSWORD=<strong password of at least 12 characters>
```

Run the seed command from the repository root:

```powershell
npm --prefix server run seed:admin
```

The seed migrates existing legacy admins into `User` without changing their
password hashes. It refuses to migrate a legacy admin whose email already
belongs to a standard SkillHub account. If creating a new admin, use an email
that is not already attached to a regular account; the seed will not promote a
standard user or reset existing passwords. Rerunning the seed does not create
duplicate admin accounts. Sign in at `/admin/login` with the legacy credentials
after migration, or the configured name, email, and password for a new account.
