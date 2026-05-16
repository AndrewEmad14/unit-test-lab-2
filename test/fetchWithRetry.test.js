
jest.mock('../src/apiClient');

const { fetchWithRetry } = require('../src/fetchWithRetry');
const { getData }        = require('../src/apiClient');



describe('fetchWithRetry', () => {


  beforeEach(() => {
    jest.clearAllMocks();
  });

  // Happy path: first attempt succeeds — no retry needed.
  it('returns data immediately when the first attempt succeeds', async () => {

    
    getData.mockResolvedValueOnce({ id: 42, name: 'item' });

    const result = await fetchWithRetry('https://api.example.com/data');

    expect(result).toEqual({ id: 42, name: 'item' });

    
    expect(getData).toHaveBeenCalledTimes(1);

   
    expect(getData).toHaveBeenCalledWith('https://api.example.com/data');
  });

 
  it('returns data on the second attempt when the first fails', async () => {

    getData
      .mockRejectedValueOnce(new Error('timeout'))   
      .mockResolvedValueOnce({ id: 7, name: 'retry' }); 

    const result = await fetchWithRetry('https://api.example.com/data');

    expect(result).toEqual({ id: 7, name: 'retry' });


    expect(getData).toHaveBeenCalledTimes(2);
  });


  it('throws after 3 failed attempts with the correct message', async () => {

   
    getData
      .mockRejectedValueOnce(new Error('timeout'))
      .mockRejectedValueOnce(new Error('timeout'))
      .mockRejectedValueOnce(new Error('service down')); 

    
    await expect(fetchWithRetry('https://api.example.com/data'))
      .rejects
      .toThrow('Failed after 3 attempts: service down');

    expect(getData).toHaveBeenCalledTimes(3);
  });


  it('respects maxRetries=1 and throws after exactly 1 failed call', async () => {

    getData.mockRejectedValueOnce(new Error('bad gateway'));

    await expect(fetchWithRetry('https://api.example.com/data', 1))
      .rejects
      .toThrow('Failed after 1 attempts: bad gateway');

    expect(getData).toHaveBeenCalledTimes(1);
  });

});