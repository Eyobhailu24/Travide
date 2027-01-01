def sponsor_card(ad):
    # Public responses never expose owner, storage keys, or unpublished fields.
    return {
        "id": ad.id,
        "title": ad.title,
        "title_am": ad.title_am,
        "title_om": ad.title_om,
        "url": ad.destination_url,
        "image": f"/api/v1/content/sponsor-ads/{ad.id}/photo" if ad.photo_id else None,
    }
