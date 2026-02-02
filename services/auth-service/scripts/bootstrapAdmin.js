const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const bootstrapAdmin = async (User) => {
    try {
        const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
        const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;

        if (!adminEmail || !adminPassword) {
            console.warn('Bootstrap: Missing BOOTSTRAP_ADMIN_EMAIL or BOOTSTRAP_ADMIN_PASSWORD in environment.');
            return;
        }

        const adminExists = await User.findOne({ role: 'admin' });

        if (adminExists) {
            console.log('Bootstrap: Admin account already exists. Skipping bootstrap.');
            return;
        }

        console.log('Bootstrap: No admin found. Creating one...');

        const passwordHash = await bcrypt.hash(adminPassword, 12);

        // Use a default name and username for the bootstrap admin
        const name = 'Admin';
        const base = 'admin';
        const tag = Math.floor(Math.random() * 9000 + 1000);
        const username = `${base}#${tag.toString().padStart(4, '0')}`;

        const adminUser = new User({
            email: adminEmail,
            passwordHash,
            name,
            username,
            role: 'admin',
            avatar: 0
        });

        await adminUser.save();
        console.log(`Bootstrap: Admin account created successfully (${adminEmail})`);
    } catch (error) {
        console.error('Bootstrap: Failed to create admin account:', error.message);
    }
};

module.exports = bootstrapAdmin;
