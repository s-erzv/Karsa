import { supabase } from './supabase';

/**
 * Logs a financial transaction into the database.
 * Automatically resolves category and subcategory IDs by name.
 * 
 * @param {Object} params - Transaction parameters
 * @param {string} params.companyId - The UUID of the company
 * @param {string} params.type - 'income', 'expense', or 'transfer'
 * @param {string} params.categoryName - Name of the financial category
 * @param {string} params.subcategoryName - Name of the financial subcategory
 * @param {number} params.amount - Transaction amount
 * @param {string} params.description - Brief description of the transaction
 * @param {Date} [params.transactionDate=new Date()] - Date of the transaction
 * @param {string} [params.paymentMethodId] - UUID of the payment method
 * @param {string} [params.sourceTable] - Reference table name (e.g., 'orders')
 * @param {string} [params.sourceId] - Reference ID from the source table
 * @param {string} [params.proofUrl] - URL to the proof of transaction
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export const logFinancialTransaction = async ({
  companyId,
  type,
  categoryName,
  subcategoryName,
  amount,
  description,
  transactionDate = new Date(),
  paymentMethodId = null,
  sourceTable = null,
  sourceId = null,
  proofUrl = null
}) => {
  try {
    
    let { data: cat, error: catErr } = await supabase
      .from('financial_categories')
      .select('id')
      .eq('company_id', companyId)
      .ilike('name', categoryName)
      .maybeSingle();

    if (catErr) throw catErr;

    if (!cat) {
      const msg = `Financial category '${categoryName}' not found for this company. Please ensure financial accounts are initialized.`;
      console.warn(msg);
      return { error: msg };
    }

    
    let { data: sub } = await supabase
      .from('financial_subcategories')
      .select('id')
      .eq('category_id', cat.id)
      .ilike('name', subcategoryName)
      .maybeSingle();

    
    const { error } = await supabase
      .from('financial_transactions')
      .insert({
        company_id: companyId,
        transaction_date: transactionDate,
        type: type.toLowerCase(),
        amount: amount,
        description: description,
        category_id: cat.id,
        subcategory_id: sub?.id || null,
        payment_method_id: paymentMethodId,
        source_table: sourceTable,
        source_id: sourceId,
        proof_url: proofUrl
      });

    if (error) throw error;
    return { success: true };

  } catch (err) {
    console.error("Critical: Failed to log financial transaction:", err);
    return { error: err.message };
  }
};