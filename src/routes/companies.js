'use strict';

const express = require('express');

const { getDb } = require('../db');
const {
  getCompany,
  listApplicationsForCompany,
  listContacts,
  addContact,
  getContact,
  deleteContact,
} = require('../companies');
const { validateContact } = require('../validate');

const router = express.Router();

function parseId(value) {
  const id = Number.parseInt(value, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function renderCompany(req, res, company, { status = 200, formValues = {}, formErrors = {}, formError = null } = {}) {
  const db = getDb();
  return res.status(status).render('company', {
    title: company.name,
    company,
    applications: listApplicationsForCompany(db, req.session.userId, company.id),
    contacts: listContacts(db, company.id),
    formValues: { name: '', role: '', email: '', linkedinUrl: '', ...formValues },
    formErrors,
    formError,
  });
}

function renderCompanyMissing(req, res) {
  return res.status(404).render('error', {
    title: 'Company not found',
    status: 404,
    heading: 'Company not found',
    message: 'That company does not exist. Head back to the board to keep tracking.',
  });
}

router.get('/companies/:id', (req, res) => {
  const id = parseId(req.params.id);
  const company = id ? getCompany(getDb(), id) : null;
  if (!company) return renderCompanyMissing(req, res);
  return renderCompany(req, res, company);
});

router.post('/companies/:id/contacts', (req, res) => {
  const id = parseId(req.params.id);
  const company = id ? getCompany(getDb(), id) : null;
  if (!company) return renderCompanyMissing(req, res);

  const { values, errors } = validateContact(req.body);
  if (Object.keys(errors).length > 0) {
    return renderCompany(req, res, company, {
      status: 400,
      formValues: values,
      formErrors: errors,
      formError: 'Check the highlighted fields and try again.',
    });
  }

  addContact(getDb(), company.id, values);
  req.session.flash = { kind: 'success', message: `Added ${values.name} to ${company.name}.` };
  return res.redirect(302, `/companies/${company.id}#contacts`);
});

router.post('/contacts/:id/delete', (req, res) => {
  const id = parseId(req.params.id);
  const contact = id ? getContact(getDb(), id) : null;
  if (!contact) {
    return res.status(404).render('error', {
      title: 'Contact not found',
      status: 404,
      heading: 'Contact not found',
      message: 'That contact has already been removed.',
    });
  }
  deleteContact(getDb(), contact.company_id, contact.id);
  req.session.flash = { kind: 'success', message: `Removed ${contact.name}.` };
  return res.redirect(302, `/companies/${contact.company_id}#contacts`);
});

module.exports = router;
