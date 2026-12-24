import { Router, Request, Response } from 'express';
import User from '../models/User';
import Order from '../models/Order';
import Dashboard from '../models/Dashboard';

const router = Router();



// POST Login with Role-based Authentication
router.post('/login', async (req: Request, res: Response) => {
  console.log(`[AUTH] Login attempt received for: ${req.body?.email}`);
  try {
    const { email, password } = req.body;
    
    // NoSQL Injection Protection & Type Validation
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ success: false, message: 'Invalid input format. Strings required.' });
    }

    if (!email || email.trim() === '') {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }
    if (!password || password.trim() === '') {
      return res.status(400).json({ success: false, message: 'Password is required' });
    }

    // Sanitize input
    const cleanEmailOrPhone = email.toLowerCase().trim().replace(/[${\}]/g, '');
    const cleanPassword = password.replace(/[${\}]/g, '');

    // Check DB User by Email or Phone
    let user = await User.findOne({
      $or: [
        { email: cleanEmailOrPhone },
        { phone: cleanEmailOrPhone }
      ]
    });

    if (!user || user.passwordHash !== cleanPassword) {
      return res.status(400).json({ success: false, message: 'Invalid credentials (email/phone or password)' });
    }



    res.json({
      success: true,
      message: 'Login successful',
      data: {
        id: user._id || `user-${Date.now()}`,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone || '',
        address: user.address || '',
        avatar: user.avatar || '',
        amcPlan: user.amcPlan || 'Gold AMC Plan',
        amcExpires: user.amcExpires || 'May 20, 2026',
        token: `jwt-session-${Date.now()}`,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST Register
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { name, email, password, role, phone, address, specialties } = req.body;

    // NoSQL Injection Protection & Type Validation
    if (typeof email !== 'string' || typeof password !== 'string' || typeof name !== 'string') {
      return res.status(400).json({ success: false, message: 'Invalid input format. Strings required.' });
    }

    if (!name || name.trim() === '') {
      return res.status(400).json({ success: false, message: 'Name is required' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address' });
    }
    if (!phone || !/^\+?[0-9\s-]{10,15}$/.test(phone.trim())) {
      return res.status(400).json({ success: false, message: 'Please provide a valid mobile number (10-15 digits)' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
    }

    // Sanitize input
    const cleanEmail = email.toLowerCase().trim().replace(/[${\}]/g, '');
    const cleanPassword = password.replace(/[${\}]/g, '');
    const cleanName = name.replace(/[${\}]/g, '');
    const cleanAddress = typeof address === 'string' ? address.trim().replace(/[${\}]/g, '') : '';

    const existing = await User.findOne({ email: cleanEmail });

    if (existing) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const newUser = new User({
      name: cleanName,
      email: cleanEmail,
      passwordHash: cleanPassword,
      role: role || 'CUSTOMER',
      phone,
      address: cleanAddress,
      specialties: Array.isArray(specialties) ? specialties : []
    });

    const savedUser = await newUser.save();

    res.status(201).json({
      success: true,
      data: {
        id: savedUser._id,
        name: savedUser.name,
        email: savedUser.email,
        role: savedUser.role,
        phone: savedUser.phone || '',
        address: savedUser.address || '',
        amcPlan: savedUser.amcPlan || 'Gold AMC Plan',
        amcExpires: savedUser.amcExpires || 'May 20, 2026',
        token: `jwt-session-${savedUser._id}`,
      },
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// POST Customer Mobile-Only Login & Registration
router.post('/customer-mobile-auth', async (req: Request, res: Response) => {
  try {
    const rawPhone = String(req.body?.phone || '').replace(/\D/g, '');
    const cleanPhone = rawPhone.length > 10 ? rawPhone.slice(-10) : rawPhone;
    const mode = req.body?.mode === 'register' ? 'register' : 'login';

    if (cleanPhone.length !== 10) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 10-digit mobile number' });
    }

    let user = await User.findOne({
      $or: [
        { phone: cleanPhone },
        { phone: `+91${cleanPhone}` },
        { phone: `91${cleanPhone}` },
        { phone: `+91 ${cleanPhone}` },
        { email: `${cleanPhone}@mobile.sktech.local` }
      ]
    });

    if (mode === 'register') {
      if (user) {
        return res.status(400).json({ success: false, message: 'Mobile number already registered. Please Login.' });
      }
      user = await new User({
        name: `Customer ${cleanPhone.slice(-4)}`,
        email: `${cleanPhone}@mobile.sktech.local`,
        passwordHash: `mobile-auth-${cleanPhone}`,
        phone: cleanPhone,
        role: 'CUSTOMER',
        address: ''
      }).save();
    } else {
      if (!user) {
        return res.status(400).json({ success: false, message: 'Mobile number not registered. Please Register first.' });
      }
    }

    return res.json({
      success: true,
      message: mode === 'register' ? 'Registration successful' : 'Login successful',
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone || cleanPhone,
        address: user.address || '',
        avatar: user.avatar || '',
        amcPlan: user.amcPlan || 'Gold AMC Plan',
        amcExpires: user.amcExpires || 'May 20, 2026',
        token: `jwt-session-${user._id}`,
      },
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Authentication failed' });
  }
});

// GET Technicians List
router.get('/technicians', async (req: Request, res: Response) => {
  try {
    const technicians = await User.find({ role: 'TECHNICIAN' }).select('-passwordHash');
    res.json({ success: true, count: technicians.length, data: technicians });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET All Employees (TECHNICIAN + ADMIN + HR) — for messaging contacts list
router.get('/employees', async (req: Request, res: Response) => {
  try {
    const employees = await User.find(
      { role: { $in: ['TECHNICIAN', 'ADMIN', 'HR'] }, isActive: { $ne: false } }
    ).select('-passwordHash').sort({ role: 1, name: 1 });
    res.json({ success: true, count: employees.length, data: employees });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET Profile — fetch user profile by email
router.get('/profile', async (req: Request, res: Response) => {
  try {
    const { email } = req.query;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });
    const user = await User.findOne({ email: (email as string).toLowerCase() }).select('-passwordHash');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, data: user });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT Profile — update name/phone/address/avatar
router.put('/profile', async (req: Request, res: Response) => {
  try {
    const { email, name, phone, address, avatar } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });
    const cleanEmail = (email as string).toLowerCase().trim();
    const updateFields: any = {};
    if (name && name.trim()) updateFields.name = name.trim();
    if (phone && phone.trim()) updateFields.phone = phone.trim();
    if (address !== undefined) updateFields.address = address.trim();
    if (avatar !== undefined) updateFields.avatar = avatar.trim();
    const updated = await User.findOneAndUpdate(
      { email: cleanEmail },
      { $set: updateFields },
      { new: true }
    ).select('-passwordHash');
    if (!updated) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, message: 'Profile updated successfully', data: updated });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST Change Password
router.post('/change-password', async (req: Request, res: Response) => {
  try {
    const { email, currentPassword, newPassword } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });
    if (!currentPassword) return res.status(400).json({ success: false, message: 'Current password is required' });
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
    }
    const user = await User.findOne({ email: (email as string).toLowerCase() });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.passwordHash !== currentPassword) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }
    user.passwordHash = newPassword;
    await user.save();
    res.json({ success: true, message: 'Password changed successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE Technician
router.delete('/technician/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Technician not found' });
    res.json({ success: true, message: 'Technician deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// UPDATE Technician Details (Name, Phone, Email, Role, Password)
router.put('/technician/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, phone, email, role, password, specialization } = req.body;
    
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Technician not found' });
    }

    if (name) user.name = name.trim();
    if (phone) user.phone = phone.trim();
    if (email) user.email = email.trim().toLowerCase();
    if (password) user.passwordHash = password;
    
    const targetRole = role || specialization;
    if (targetRole) {
      if (targetRole.toUpperCase() === 'HR') {
        user.role = 'HR' as any;
        user.specialties = ['HR'];
      } else {
        user.role = 'TECHNICIAN';
        user.specialties = [targetRole];
      }
    }

    await user.save();
    res.json({ success: true, message: 'Technician updated successfully', data: user });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DEACTIVATE Technician
router.put('/technician/:id/deactivate', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    const updated = await User.findByIdAndUpdate(id, { isActive }, { new: true });
    if (!updated) return res.status(404).json({ success: false, message: 'Technician not found' });
    res.json({ success: true, message: 'Technician status updated', data: updated });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
