
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose              = require('mongoose');
const Product               = require('../models/Product');
const {createProduct,getAvailableProducts, discontinue,} = require('../service/productService');

// ─── Lifecycle ───────────────────────────────────────────────
// These three hooks manage one shared server for the entire suite.
// Starting the server is slow (~1-2 s); doing it once in beforeAll
// and reusing it is far faster than spinning up per test.

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri   = mongoServer.getUri();

  
  await mongoose.connect(uri);
});

afterEach(async () => {
  
  await Product.deleteMany({});
});

afterAll(async () => {
  
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('productService', () => {


  describe('createProduct', () => {

  
    it('creates and returns a product with correct fields', async () => {

      const product = await createProduct({
        name:  'Widget',
        slug:  'widget',
        price: 9.99,
      });

   
      expect(product.name).toBe('Widget');
      expect(product.slug).toBe('widget');
      expect(product.price).toBe(9.99);

  
      expect(product.inStock).toBe(true);

      expect(product._id).toBeDefined();
    });

 
    it('throws "Slug already in use" when the slug already exists', async () => {

     
      await Product.create({ name: 'First', slug: 'dupe-slug', price: 1 });

      await expect(createProduct({ name: 'Second', slug: 'dupe-slug', price: 2 }))
        .rejects
        .toThrow('Slug already in use');
    });

    it('rejects a negative price with a Mongoose ValidationError', async () => {

     
      try {
        await createProduct({ name: 'Bad', slug: 'bad', price: -1 });
      } catch (err) {
        expect(err.name).toBe('ValidationError');
        expect(err.errors.price).toBeDefined();
      }
    });

  });


  describe('getAvailableProducts', () => {

   
    it('returns only in-stock products', async () => {

      
      await Product.create([
        { name: 'In Stock Item',  slug: 'in-stock',  price: 5, inStock: true  },
        { name: 'Out of Stock',   slug: 'oos',        price: 3, inStock: false },
      ]);

      const results = await getAvailableProducts();

      expect(results).toHaveLength(1);

      expect(results[0].slug).toBe('in-stock');

      const slugs = results.map(p => p.slug);
      expect(slugs).not.toContain('oos');
    });

  
    it('returns an empty array when no products are in stock', async () => {

      await Product.create({ name: 'Gone', slug: 'gone', price: 1, inStock: false });

      const results = await getAvailableProducts();

      expect(results).toEqual([]);
    });

  });


 
});