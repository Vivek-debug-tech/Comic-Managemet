const express = require('express');
const { requireAdmin } = require('../../middleware/auth');
const { listCustomers, createCustomer, updateCustomer, deleteCustomer } = require('../../controllers/customersController');

const router = express.Router();
router.use(requireAdmin);

router.get('/', listCustomers);
router.post('/', createCustomer);
router.patch('/:id', updateCustomer);
router.delete('/:id', deleteCustomer);

module.exports = router;
