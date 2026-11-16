function resolver({ data, error }) {
    if (error) throw error
    return data
}

module.exports = resolver